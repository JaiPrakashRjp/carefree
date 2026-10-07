"""per-person time zones, exact medicine times, dose log, family dashboard login

Revision ID: 0005_schedules
Revises: 0004_message_error
Create Date: 2026-10-07

"""
from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0005_schedules"
down_revision: Union[str, None] = "0004_message_error"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("parents", sa.Column("timezone", sa.String(64), nullable=False, server_default="Asia/Kolkata"))

    op.add_column("families", sa.Column("summary_time", sa.String(5), nullable=False, server_default="19:00"))
    op.add_column("families", sa.Column("email", sa.String(254)))
    op.add_column("families", sa.Column("password_hash", sa.String(255)))
    op.add_column("families", sa.Column("last_login_at", sa.DateTime(timezone=True)))
    op.create_index("ix_families_email", "families", ["email"], unique=True)

    op.add_column("medicines", sa.Column("kind", sa.String(30), nullable=False, server_default="tablet"))
    op.add_column("medicines", sa.Column("dose", sa.String(60)))
    # Old slot names become clock times (HH:MM) in the parent's time zone.
    op.execute(
        """
        UPDATE medicines SET times = ARRAY(
            SELECT CASE t WHEN 'morning' THEN '08:00' WHEN 'afternoon' THEN '14:00' WHEN 'night' THEN '20:30' ELSE t END
            FROM unnest(times) AS t
        )
        """
    )

    op.create_table(
        "medicine_doses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parents.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("dose_date", sa.Date(), nullable=False),
        sa.Column("dose_time", sa.String(5), nullable=False),
        sa.Column("medicines", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("critical", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(10), nullable=False, server_default="sent"),
        sa.Column("sent_at", sa.DateTime(timezone=True)),
        sa.Column("answered_at", sa.DateTime(timezone=True)),
        sa.Column("followup_sent_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("parent_id", "dose_date", "dose_time"),
    )
    op.create_index("ix_medicine_doses_parent_id", "medicine_doses", ["parent_id"])
    op.execute("ALTER TABLE medicine_doses ENABLE ROW LEVEL SECURITY")  # same as every other table: backend only


def downgrade() -> None:
    op.drop_index("ix_medicine_doses_parent_id", table_name="medicine_doses")
    op.drop_table("medicine_doses")
    op.drop_column("medicines", "dose")
    op.drop_column("medicines", "kind")
    op.drop_index("ix_families_email", table_name="families")
    op.drop_column("families", "last_login_at")
    op.drop_column("families", "password_hash")
    op.drop_column("families", "email")
    op.drop_column("families", "summary_time")
    op.drop_column("parents", "timezone")
