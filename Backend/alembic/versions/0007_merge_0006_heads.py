"""merge heads 0006

Revision ID: 0007_merge_0006_heads
Revises: 0006_add_enrolled_at_session_followup, 0006_create_attendance_sessions
Create Date: 2025-10-03 00:30:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0007_merge_0006_heads'
down_revision = ('0006_add_enrolled_at_session_followup','0006_create_attendance_sessions')
branch_labels = None
depends_on = None


def upgrade():
    # merge-only revision: no DB changes
    pass


def downgrade():
    pass
