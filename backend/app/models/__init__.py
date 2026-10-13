"""Import every model here so Alembic autogenerate sees all tables."""

from app.models.ai_usage import AIUsage
from app.models.alert import FOUNDER_STEP, Alert
from app.models.contact import Contact
from app.models.daily_check import DailyCheck
from app.models.family import Family
from app.models.medicine import Medicine
from app.models.medicine_dose import DOSE_STATUSES, MedicineDose
from app.models.memory import Memory
from app.models.message import Message
from app.models.parent import Parent
from app.models.profile import Profile
from app.models.user import ROLES, User

__all__ = [
    "AIUsage",
    "Alert",
    "Contact",
    "DailyCheck",
    "Family",
    "FOUNDER_STEP",
    "Medicine",
    "MedicineDose",
    "DOSE_STATUSES",
    "Memory",
    "Message",
    "Parent",
    "Profile",
    "ROLES",
    "User",
]
