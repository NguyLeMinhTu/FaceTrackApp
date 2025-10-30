"""add attendance mode and recognition fields

Revision ID: 0008_add_attendance_mode
Revises: 0007_merge_0006_heads
Create Date: 2025-10-03 17:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '0008_add_attendance_mode'
down_revision = '0007_merge_0006_heads'
branch_labels = None
depends_on = None


def upgrade():
    # attendance_sessions: add mode and status
    op.add_column('attendance_sessions', sa.Column('mode', sa.String(length=20), nullable=False, server_default='student_self'))
    op.add_column('attendance_sessions', sa.Column('status', sa.String(length=20), nullable=False, server_default='ongoing'))

    # recognition_logs: add attendance_status and approved_by
    op.add_column('recognition_logs', sa.Column('attendance_status', sa.String(length=20), nullable=True))
    op.add_column('recognition_logs', sa.Column('approved_by', sa.String(length=50), nullable=True))


def downgrade():
    op.drop_column('recognition_logs', 'approved_by')
    op.drop_column('recognition_logs', 'attendance_status')
    op.drop_column('attendance_sessions', 'status')
    op.drop_column('attendance_sessions', 'mode')
