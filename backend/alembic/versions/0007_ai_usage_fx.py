"""AI usage: the dollar → rupee rate at the time of each call

Revision ID: 0007_ai_usage_fx
Revises: 0006_ai_usage
Create Date: 2026-10-14

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0007_ai_usage_fx"
down_revision: Union[str, None] = "0006_ai_usage"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("ai_usage", sa.Column("usd_to_inr", sa.Numeric(10, 4)))  # null on older rows: today's rate is used


def downgrade() -> None:
    op.drop_column("ai_usage", "usd_to_inr")
