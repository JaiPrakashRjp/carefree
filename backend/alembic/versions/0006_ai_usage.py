"""AI usage: tokens, time and cost of every Gemini call

Revision ID: 0006_ai_usage
Revises: 0005_schedules
Create Date: 2026-10-13

"""
from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0006_ai_usage"
down_revision: Union[str, None] = "0005_schedules"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ai_usage",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("family_id", postgresql.UUID(as_uuid=True)),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True)),
        sa.Column("message_id", postgresql.UUID(as_uuid=True)),
        sa.Column("purpose", sa.String(20), nullable=False),
        sa.Column("model", sa.String(80), nullable=False),
        sa.Column("text_in_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("audio_in_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("out_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("thinking_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("cost_usd", sa.Numeric(12, 6), nullable=False, server_default="0"),
        sa.Column("duration_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_ai_usage_created", "ai_usage", ["created_at"])
    op.create_index("ix_ai_usage_message", "ai_usage", ["message_id"])
    op.create_index("ix_ai_usage_parent_created", "ai_usage", ["parent_id", "created_at"])
    op.execute("ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY")  # same as every other table: backend only


def downgrade() -> None:
    op.drop_index("ix_ai_usage_parent_created", table_name="ai_usage")
    op.drop_index("ix_ai_usage_message", table_name="ai_usage")
    op.drop_index("ix_ai_usage_created", table_name="ai_usage")
    op.drop_table("ai_usage")
