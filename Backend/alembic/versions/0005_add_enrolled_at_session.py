"""add enrolled_at_session to enrollments

Revision ID: 0005_add_enrolled_at_session
Revises: 0004_add_course_user_fields
Create Date: 2025-10-02 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0005_add_enrolled_at_session'
down_revision = '0004_add_course_user_fields'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('enrollments', sa.Column('enrolled_at_session', sa.Integer(), nullable=True))


def downgrade():
    op.drop_column('enrollments', 'enrolled_at_session')
