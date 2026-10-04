"""initial schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-10-03

"""
from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = [
    "families", "parents", "medicines", "contacts", "profiles",
    "messages", "daily_checks", "memories", "alerts",
]


def _id() -> sa.Column:
    return sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True)


def _created() -> sa.Column:
    return sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)


def _fk(name: str, table: str) -> sa.Column:
    return sa.Column(name, postgresql.UUID(as_uuid=True), sa.ForeignKey(f"{table}.id", ondelete="CASCADE"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "families",
        _id(),
        sa.Column("child_name", sa.String(120), nullable=False),
        sa.Column("relation", sa.String(40), nullable=False),
        sa.Column("whatsapp", sa.String(20), nullable=False),
        sa.Column("country", sa.String(80), nullable=False),
        sa.Column("city", sa.String(80)),
        sa.Column("timezone", sa.String(64), nullable=False),
        sa.Column("last_summary_date", sa.Date()),
        _created(),
    )
    op.create_index("ix_families_whatsapp", "families", ["whatsapp"], unique=True)

    op.create_table(
        "parents",
        _id(),
        _fk("family_id", "families"),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("call_name", sa.String(60), nullable=False),
        sa.Column("whatsapp", sa.String(20), nullable=False),
        sa.Column("language", sa.String(40), nullable=False),
        sa.Column("lives_with", sa.String(20), nullable=False),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("conditions", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("other_conditions", sa.Text()),
        sa.Column("hospital_name", sa.String(160)),
        sa.Column("hospital_phone", sa.String(20)),
        sa.Column("checkin_time", sa.String(5), nullable=False),
        sa.Column("consent_at", sa.DateTime(timezone=True)),
        sa.Column("stopped_at", sa.DateTime(timezone=True)),
        sa.Column("last_checkin_sent_at", sa.DateTime(timezone=True)),
        sa.Column("last_inbound_at", sa.DateTime(timezone=True)),
        _created(),
    )
    op.create_index("ix_parents_family_id", "parents", ["family_id"])
    op.create_index("ix_parents_whatsapp", "parents", ["whatsapp"], unique=True)

    op.create_table(
        "medicines",
        _id(),
        _fk("parent_id", "parents"),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("times", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("critical", sa.Boolean(), nullable=False),
        _created(),
    )
    op.create_index("ix_medicines_parent_id", "medicines", ["parent_id"])

    op.create_table(
        "contacts",
        _id(),
        _fk("family_id", "families"),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("relation", sa.String(40)),
        sa.Column("near_parent", sa.Boolean(), nullable=False),
        sa.Column("priority", sa.Integer(), nullable=False),
        sa.Column("consent_status", sa.String(10), nullable=False),
        _created(),
    )
    op.create_index("ix_contacts_family_id", "contacts", ["family_id"])
    op.create_index("ix_contacts_phone", "contacts", ["phone"])

    op.create_table(
        "profiles",
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("parents.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("profile_json", postgresql.JSONB(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "messages",
        _id(),
        _fk("parent_id", "parents"),
        sa.Column("direction", sa.String(10), nullable=False),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("content", sa.Text()),
        sa.Column("transcript", sa.Text()),
        sa.Column("wa_message_id", sa.String(128)),
        _created(),
    )
    op.create_index("ix_messages_parent_id", "messages", ["parent_id"])

    op.create_table(
        "daily_checks",
        _id(),
        _fk("parent_id", "parents"),
        sa.Column("check_date", sa.Date(), nullable=False),
        sa.Column("sleep", sa.Text()),
        sa.Column("food", sa.Text()),
        sa.Column("medicines_taken", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("medicines_missed", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("pain", sa.Text()),
        sa.Column("mood", sa.Text()),
        sa.Column("notes", sa.Text()),
        sa.Column("replied", sa.Boolean(), nullable=False),
        sa.Column("med_slots_asked", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("followup_alerted", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("parent_id", "check_date"),
    )
    op.create_index("ix_daily_checks_parent_id", "daily_checks", ["parent_id"])

    op.create_table(
        "memories",
        _id(),
        _fk("parent_id", "parents"),
        sa.Column("fact", sa.Text(), nullable=False),
        _created(),
    )
    op.create_index("ix_memories_parent_id", "memories", ["parent_id"])

    op.create_table(
        "alerts",
        _id(),
        _fk("parent_id", "parents"),
        sa.Column("level", sa.String(10), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("step", sa.Integer(), nullable=False),
        sa.Column("last_step_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("acknowledged_by", sa.String(120)),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True)),
        _created(),
    )
    op.create_index("ix_alerts_parent_id", "alerts", ["parent_id"])

    # Supabase exposes tables through its public REST API. RLS with no policies
    # blocks that, so only this backend (direct DB connection) can read health data.
    for table in TABLES:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in reversed(TABLES):
        op.drop_table(table)
