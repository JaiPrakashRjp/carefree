"""Sign-up: save the form, build the care profile, ask parent and contacts for consent."""

import logging
import uuid

from sqlalchemy.orm import Session

from app.config import settings
from app.dao import ContactDAO, FamilyDAO, ParentDAO
from app.db import get_session
from app.models import Contact, Family, Medicine, Parent
from app.schemas import SignupRequest, SignupResponse
from app.services import conversation_service as convo
from app.services import auth_service, profile_service
from app.services.monitoring_service import notify_admin

log = logging.getLogger(__name__)


class SignupError(ValueError):
    pass


def register(req: SignupRequest) -> SignupResponse:
    with get_session() as session:
        families, parents = FamilyDAO(session), ParentDAO(session)

        if parents.get_by_whatsapp(req.parent.whatsapp):
            raise SignupError("This parent's WhatsApp number is already registered.")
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

        parent = parents.add(
            Parent(
                family_id=family.id,
                name=req.parent.name,
                call_name=req.parent.call_name,
                whatsapp=req.parent.whatsapp,
                language=req.parent.language,
                lives_with=req.parent.lives_with,
                address=req.parent.address,
                checkin_time=req.parent.checkin_time,
                timezone=req.parent.timezone,
                conditions=list(req.health.conditions),
                other_conditions=req.health.other_conditions,
                hospital_name=req.health.hospital_name,
                hospital_phone=req.health.hospital_phone,
            )
        )
        for med in req.medicines:
            session.add(Medicine(
                parent_id=parent.id, name=med.name.strip(), kind=med.kind, dose=med.dose,
                times=list(med.times), critical=med.critical,
            ))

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
        family_id, parent_id = family.id, parent.id
        log.info(
            "Sign-up saved: family %s (%s, %s) → parent %s (%s, %s, %s), %d medicine(s), %d contact(s)",
            family_id, req.child.email, req.child.whatsapp, parent_id, req.parent.whatsapp,
            req.parent.language, req.parent.timezone, len(req.medicines), len(req.contacts),
        )

    notify_admin(f"🆕 New sign-up: {req.child.name} for {req.parent.name} ({req.parent.language})")
    return SignupResponse(
        family_id=family_id,
        parent_id=parent_id,
        message="Registered. We are now asking your parent and emergency contacts for consent on WhatsApp.",
    )


def onboard(parent_id: uuid.UUID) -> None:
    """Runs in the background after sign-up: AI profile + consent messages. Never raises."""
    with get_session() as session:
        parent = session.get(Parent, parent_id)
        if parent is None:
            return
        send_child_welcome(session, parent)
        profile_service.build_and_save(session, parent.family, parent)
        send_invites(session, parent)


def send_child_welcome(session: Session, parent: Parent) -> None:
    """Welcome the child who signed up. Their "Yes" tap opens the 24h window, so later updates reach them."""
    try:
        convo.send_template(
            session,
            convo.child_party(parent),
            settings.wa_template_child_welcome,
            [parent.family.child_name, parent.call_name],
            button_payloads=["child_welcome_yes"],
        )
    except Exception:
        log.exception("Child welcome failed")
        notify_admin(f"Welcome message to {parent.family.child_name} ({parent.family.whatsapp}) could not be sent")


def send_invites(session: Session, parent: Parent) -> dict[str, int]:
    """Ask the parent for consent (if not given yet) and invite pending emergency contacts.
    Safe to call again, e.g. after templates get approved. Returns counts of sent / failed messages."""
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

    for contact in ContactDAO(session).list_for_family(family.id):
        if contact.consent_status != "pending":
            continue
        attempt(lambda contact=contact: convo.send_template(
            session,
            convo.contact_party(contact, parent),
            settings.wa_template_contact_invite,
            [contact.name, family.child_name, parent.name],
            button_payloads=["contact_yes"],
        ))

    if result["failed"]:
        notify_admin(f"{result['failed']} consent/invite message(s) for {parent.name} could not be sent")
    return result
