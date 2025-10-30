"""add enrolled_at_session to enrollments (follow-up)

Revision ID: 0006_add_enrolled_at_session_followup
Revises: 0005_add_enrolled_at_session
Create Date: 2025-10-02 00:05:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0006_add_enrolled_at_session_followup'
down_revision = '0005_add_enrolled_at_session'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('enrollments', sa.Column('enrolled_at_session', sa.Integer(), nullable=True))


def downgrade():
    op.drop_column('enrollments', 'enrolled_at_session')
