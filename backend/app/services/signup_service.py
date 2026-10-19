"""Sign-up: save the form, build the care profile, ask parent and contacts for consent."""

import logging
import uuid

from sqlalchemy.orm import Session

from app.config import settings
from app.dao import ContactDAO, FamilyDAO, ParentDAO
from app.db import get_session
from app.models import Contact, Family, Medicine, Parent
from app.schemas import SignupRequest, SignupResponse
from app.schemas.signup import MAX_PARENTS, ParentBundleIn
from app.services import conversation_service as convo
from app.services import auth_service, profile_service
from app.services.monitoring_service import notify_admin

log = logging.getLogger(__name__)


class SignupError(ValueError):
    pass


def register(req: SignupRequest) -> SignupResponse:
    with get_session() as session:
        families, parents = FamilyDAO(session), ParentDAO(session)
        bundles = req.bundles()

        for b in bundles:
            if parents.get_by_whatsapp(b.parent.whatsapp):
                who = b.parent.call_name if len(bundles) > 1 else "This parent"
                raise SignupError(f"{who}'s WhatsApp number is already registered.")
        email_owner = families.get_by_email(req.child.email)
        if email_owner is not None and email_owner.whatsapp != req.child.whatsapp:
            raise SignupError("This email is already used by another family. Log in instead.")

        # One child can register more than one parent: reuse the family if it exists.
        family = families.get_by_whatsapp(req.child.whatsapp)
        if family is None:
            family = families.add(
                Family(
                    child_name=req.child.name,
                    relation=req.child.relation,
                    whatsapp=req.child.whatsapp,
                    country=req.child.country,
                    city=req.child.city,
                    timezone=req.child.timezone,
                    summary_time=req.child.summary_time,
                    email=req.child.email,
                    password_hash=auth_service.hash_password(req.child.password),
                )
            )

        added = [_save_parent(session, family.id, b) for b in bundles]

        existing = {c.phone for c in ContactDAO(session).list_for_family(family.id)}
        next_priority = len(existing) + 1
        for c in req.contacts:
            if c.phone in existing:
                continue
            session.add(
                Contact(
                    family_id=family.id, name=c.name, phone=c.phone, relation=c.relation,
                    near_parent=c.near_parent, priority=next_priority, consent_status="pending",
                )
            )
            next_priority += 1
        session.flush()
        family_id, parent_ids = family.id, [p.id for p in added]
        for b, pid in zip(bundles, parent_ids):
            log.info(
                "Sign-up saved: family %s (%s, %s) → parent %s (%s, %s, %s), %d medicine(s), %d contact(s)",
                family_id, req.child.email, req.child.whatsapp, pid, b.parent.whatsapp,
                b.parent.language, b.parent.timezone, len(b.medicines), len(req.contacts),
            )

    names = ", ".join(f"{b.parent.name} ({b.parent.language})" for b in bundles)
    notify_admin(f"🆕 New sign-up: {req.child.name} for {names}")
    return SignupResponse(
        family_id=family_id,
        parent_id=parent_ids[0],
        parent_ids=parent_ids,
        message="Registered. We are now asking your parent and emergency contacts for consent on WhatsApp.",
    )


def _save_parent(session: Session, family_id: uuid.UUID, b: ParentBundleIn) -> Parent:
    """One parent with their health details and medicines."""
    parent = ParentDAO(session).add(
        Parent(
            family_id=family_id,
            name=b.parent.name,
            call_name=b.parent.call_name,
            whatsapp=b.parent.whatsapp,
            language=b.parent.language,
            lives_with=b.parent.lives_with,
            address=b.parent.address,
            checkin_time=b.parent.checkin_time,
            timezone=b.parent.timezone,
            conditions=list(b.health.conditions),
            other_conditions=b.health.other_conditions,
            hospital_name=b.health.hospital_name,
            hospital_phone=b.health.hospital_phone,
        )
    )
    for med in b.medicines:
        session.add(Medicine(
            parent_id=parent.id, name=med.name.strip(), kind=med.kind, dose=med.dose,
            times=list(med.times), critical=med.critical, food=med.food, start_date=med.start_date, end_date=med.end_date,
        ))
    return parent


def add_parent(family_id: uuid.UUID, b: ParentBundleIn) -> uuid.UUID:
    """Family dashboard "Add a parent": one more parent in an existing family (contacts are shared, not re-entered)."""
    with get_session() as session:
        family = session.get(Family, family_id)
        if family is None:
            raise SignupError("Family not found.")
        if len(family.parents) >= MAX_PARENTS:
            raise SignupError(f"A family can have up to {MAX_PARENTS} parents.")
        if b.parent.whatsapp == family.whatsapp:
            raise SignupError("Your parent's WhatsApp number must be different from yours.")
        if ParentDAO(session).get_by_whatsapp(b.parent.whatsapp):
            raise SignupError("This parent's WhatsApp number is already registered.")
        parent_id = _save_parent(session, family.id, b).id
        session.flush()
        child_name = family.child_name
        log.info("Parent added from the family dashboard: family %s → parent %s (%s, %s), %d medicine(s)",
                 family_id, parent_id, b.parent.whatsapp, b.parent.language, len(b.medicines))
    notify_admin(f"➕ {child_name} added a parent: {b.parent.name} ({b.parent.language})")
    return parent_id


def onboard_added_parent(parent_id: uuid.UUID) -> None:
    """Background, after "Add a parent": AI profile + the parent's consent request. Contacts were invited already."""
    with get_session() as session:
        parent = session.get(Parent, parent_id)
        if parent is None:
            return
        profile_service.build_and_save(session, parent.family, parent)
        send_invites(session, parent, invite_contacts=False)


def joined_names(names: list[str]) -> str:
    """"Amma", "Amma and Appa", "Amma, Appa and Ajji"."""
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


def onboard(parent_ids: list[uuid.UUID]) -> None:
    """Runs in the background after sign-up: AI profile + consent messages. Never raises.
    With several parents the child gets one welcome and each contact one invite naming them all."""
    with get_session() as session:
        added = [p for p in (session.get(Parent, pid) for pid in parent_ids) if p is not None]
        if not added:
            return
        send_child_welcome(session, added[0], call_names=joined_names([p.call_name for p in added]))
        for parent in added:
            profile_service.build_and_save(session, parent.family, parent)
        for i, parent in enumerate(added):
            send_invites(session, parent, invite_contacts=i == 0, parent_names=joined_names([p.name for p in added]))


def send_child_welcome(session: Session, parent: Parent, call_names: str | None = None) -> None:
    """Welcome the child who signed up. Their "Yes" tap opens the 24h window, so later updates reach them."""
    try:
        convo.send_template(
            session,
            convo.child_party(parent),
            settings.wa_template_child_welcome,
            [parent.family.child_name, call_names or parent.call_name],
            button_payloads=["child_welcome_yes"],
        )
    except Exception:
        log.exception("Child welcome failed")
        notify_admin(f"Welcome message to {parent.family.child_name} ({parent.family.whatsapp}) could not be sent")


def send_invites(
    session: Session, parent: Parent, invite_contacts: bool = True, parent_names: str | None = None,
) -> dict[str, int]:
    """Ask the parent for consent (if not given yet) and invite pending emergency contacts.
    Safe to call again, e.g. after templates get approved. Returns counts of sent / failed messages.
    `parent_names` replaces the parent's name in the contact invite when one sign-up added several parents."""
    family = parent.family
    result = {"sent": 0, "failed": 0}

    def attempt(send) -> None:
        try:
            send()
            result["sent"] += 1
        except Exception:
            log.exception("Invite failed")
            result["failed"] += 1

    if parent.consent_at is None and parent.stopped_at is None:
        attempt(lambda: convo.send_template(
            session,
            convo.parent_party(parent),
            settings.wa_template_parent_intro,
            [parent.call_name, family.child_name],
            button_payloads=["consent_yes", "consent_no"],
        ))

    for contact in ContactDAO(session).list_for_family(family.id) if invite_contacts else []:
        if contact.consent_status != "pending":
            continue
        attempt(lambda contact=contact: convo.send_template(
            session,
            convo.contact_party(contact, parent),
            settings.wa_template_contact_invite,
            [contact.name, family.child_name, parent_names or parent.name],
            button_payloads=["contact_yes"],
        ))

    if result["failed"]:
        notify_admin(f"{result['failed']} consent/invite message(s) for {parent.name} could not be sent")
    return result
