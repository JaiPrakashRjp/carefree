import uuid

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Contact


class ContactDAO(BaseDAO[Contact]):
    model = Contact

    def list_for_family(self, family_id: uuid.UUID) -> list[Contact]:
        stmt = select(Contact).where(Contact.family_id == family_id).order_by(Contact.priority)
        return list(self.session.scalars(stmt))

    def list_by_phone(self, phone: str) -> list[Contact]:
        """One person can be an emergency contact for several families."""
        return list(self.session.scalars(select(Contact).where(Contact.phone == phone)))

    def set_consent(self, contact: Contact, status: str) -> None:
        contact.consent_status = status
