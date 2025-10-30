"""add middle_name and first_name to users

Revision ID: 0020_add_middle_first_name
Revises: 0011_add_course_fks
Create Date: 2025-10-16 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0020_add_middle_first_name'
down_revision = '0011_add_course_fks'
branch_labels = None
depends_on = None


def upgrade():
    # Add nullable columns for compatibility with bulk import
    op.add_column('users', sa.Column('middle_name', sa.String(length=100), nullable=True))
    op.add_column('users', sa.Column('first_name', sa.String(length=100), nullable=True))


def downgrade():
    op.drop_column('users', 'first_name')
    op.drop_column('users', 'middle_name')
