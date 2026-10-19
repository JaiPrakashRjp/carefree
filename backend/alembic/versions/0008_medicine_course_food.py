"""Medicines: before / after food, and an optional From–To course

Revision ID: 0008_medicine_course_food
Revises: 0007_ai_usage_fx
Create Date: 2026-10-19

"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "0008_medicine_course_food"
down_revision: Union[str, None] = "0007_ai_usage_fx"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # All nullable: existing medicines stay "every day, food doesn't matter".
    op.add_column("medicines", sa.Column("food", sa.String(10)))
    op.add_column("medicines", sa.Column("start_date", sa.Date()))
    op.add_column("medicines", sa.Column("end_date", sa.Date()))


def downgrade() -> None:
    op.drop_column("medicines", "end_date")
    op.drop_column("medicines", "start_date")
    op.drop_column("medicines", "food")
