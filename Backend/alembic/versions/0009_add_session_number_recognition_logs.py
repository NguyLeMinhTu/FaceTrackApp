"""add session_number to recognition_logs

Revision ID: 0009_add_session_num
Revises: 0008_add_attendance_mode
Create Date: 2025-10-06 12:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0009_add_session_num'
down_revision = '0008_add_attendance_mode'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('recognition_logs', sa.Column('session_number', sa.Integer(), nullable=True))


def downgrade():
    op.drop_column('recognition_logs', 'session_number')
