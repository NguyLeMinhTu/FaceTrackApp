"""drop system_config table

Revision ID: 0013_drop_system_config
Revises: 0012_add_middle_first_name
Create Date: 2025-10-21 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0013_drop_system_config'
down_revision = '0020_add_middle_first_name'
branch_labels = None
depends_on = None


def upgrade():
    op.drop_table('system_config')


def downgrade():
    op.create_table(
        'system_config',
        sa.Column('id', sa.Integer(), primary_key=True, index=True),
        sa.Column('model_name', sa.String(length=50), nullable=False),
        sa.Column('threshold', sa.Float(), nullable=False),
        sa.Column('rate_limit', sa.Integer(), nullable=False),
        sa.Column('updated_by', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()')),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('now()'), onupdate=sa.text('now()')),
    )
