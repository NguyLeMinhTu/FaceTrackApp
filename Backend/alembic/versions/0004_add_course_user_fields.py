"""add notifications to users and session fields to courses

Revision ID: 0004_add_course_user_fields
Revises: 0003_convert_embedding_to_vector
Create Date: 2025-10-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0004_add_course_user_fields'
down_revision = '0003_convert_embedding_to_vector'
branch_labels = None
depends_on = None


def upgrade():
    # Add notifications JSONB column to users
    # Use raw SQL for default to ensure proper JSONB literal
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS notifications JSONB DEFAULT '[]'::jsonb;")

    # Add num_sessions and current_session to courses
    op.add_column('courses', sa.Column('num_sessions', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('courses', sa.Column('current_session', sa.Integer(), nullable=False, server_default='0'))

    # Optional: create indexes if needed (not strictly necessary)
    # op.create_index(op.f('ix_courses_course_id'), 'courses', ['course_id'], unique=True)


def downgrade():
    # Drop added columns
    op.drop_column('courses', 'current_session')
    op.drop_column('courses', 'num_sessions')
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS notifications;")
