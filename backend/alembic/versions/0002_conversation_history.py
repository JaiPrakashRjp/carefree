"""conversation history: link every message to a family and a party

Revision ID: 0002_conversation_history
Revises: 0001_initial
Create Date: 2026-10-03

"""
from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0002_conversation_history"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "messages",
        sa.Column("family_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("families.id", ondelete="CASCADE")),
    )
    op.add_column("messages", sa.Column("party", sa.String(10), nullable=False, server_default="parent"))
    op.add_column("messages", sa.Column("phone", sa.String(20)))
    op.add_column("messages", sa.Column("status", sa.String(10), nullable=False, server_default="sent"))

    # Existing rows were all parent messages: fill family, phone and status from the parent.
    op.execute(
        """
        UPDATE messages m
        SET family_id = p.family_id,
            phone = p.whatsapp,
            status = CASE WHEN m.direction = 'inbound' THEN 'received' ELSE 'sent' END
        FROM parents p
        WHERE m.parent_id = p.id
        """
    )
    op.alter_column("messages", "family_id", nullable=False)
    op.alter_column("messages", "parent_id", nullable=True)

    op.drop_index("ix_messages_parent_id", table_name="messages")
    op.create_index("ix_messages_family_created", "messages", ["family_id", "created_at"])
    op.create_index("ix_messages_parent_created", "messages", ["parent_id", "created_at"])
    op.create_index("ix_messages_wa_message_id", "messages", ["wa_message_id"])


def downgrade() -> None:
    op.drop_index("ix_messages_wa_message_id", table_name="messages")
    op.drop_index("ix_messages_parent_created", table_name="messages")
    op.drop_index("ix_messages_family_created", table_name="messages")
    op.execute("DELETE FROM messages WHERE parent_id IS NULL")
    op.alter_column("messages", "parent_id", nullable=False)
    op.create_index("ix_messages_parent_id", "messages", ["parent_id"])
    op.drop_column("messages", "status")
    op.drop_column("messages", "phone")
    op.drop_column("messages", "party")
    op.drop_column("messages", "family_id")
