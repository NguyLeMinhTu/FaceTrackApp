"""
add user.has_face and user.last_face_image

Revision ID: 0010_add_user_face_fields
Revises: 0009_add_session_num
Create Date: 2025-10-13 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0010_add_user_face_fields'
down_revision = '0009_add_session_num'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('users', sa.Column('has_face', sa.Boolean(), nullable=True, server_default=sa.false()))
    op.add_column('users', sa.Column('last_face_image', sa.String(length=255), nullable=True))


def downgrade():
    op.drop_column('users', 'last_face_image')
    op.drop_column('users', 'has_face')
