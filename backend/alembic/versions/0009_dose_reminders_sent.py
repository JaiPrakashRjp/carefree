"""Medicine doses: how many reminders went out (3 in all, 10 minutes apart, then missed)

Revision ID: 0009_dose_reminders_sent
Revises: 0008_medicine_course_food
Create Date: 2026-10-19

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0009_dose_reminders_sent"
down_revision: Union[str, None] = "0008_medicine_course_food"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("medicine_doses", sa.Column("reminders_sent", sa.Integer(), nullable=False, server_default="1"))
    # Doses that already had their (old, single) follow-up count as 2 reminders.
    op.execute("UPDATE medicine_doses SET reminders_sent = 2 WHERE followup_sent_at IS NOT NULL")


def downgrade() -> None:
    op.drop_column("medicine_doses", "reminders_sent")
