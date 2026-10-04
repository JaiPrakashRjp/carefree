"""delivery error reason on messages

Revision ID: 0004_message_error
Revises: 0003_users
Create Date: 2026-10-04

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0004_message_error"
down_revision: Union[str, None] = "0003_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("messages", sa.Column("error", sa.Text()))


def downgrade() -> None:
    op.drop_column("messages", "error")
