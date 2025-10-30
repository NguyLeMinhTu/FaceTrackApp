"""add constraints and indexes

Revision ID: 0002_constraints_indexes
Revises: 0001_initial
Create Date: 2025-09-27 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0002_constraints_indexes'
down_revision = '0001_initial'
branch_labels = None
depends_on = None


def upgrade():
    # Users: add unique constraints for business keys (create unique indexes idempotently)
    op.execute("""
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_user_id ON users (user_id);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email ON users (email);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_phone ON users (phone);
    """)

    # Face encodings: index user_id idempotently
    op.execute("""
    CREATE INDEX IF NOT EXISTS ix_face_encodings_user_id ON face_encodings (user_id);
    """)

    # Add FK from face_encodings.user_id -> users.user_id if not exists
    op.execute("""
    DO $$
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.constraint_name = 'fk_face_encodings_user_id_users_user_id'
        ) THEN
            ALTER TABLE face_encodings
            ADD CONSTRAINT fk_face_encodings_user_id_users_user_id
            FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE;
        END IF;
    END
    $$;
    """)

    # Recognition logs: useful indexes (idempotent)
    op.execute("""
    CREATE INDEX IF NOT EXISTS ix_recognition_logs_user_id ON recognition_logs (user_id);
    CREATE INDEX IF NOT EXISTS ix_recognition_logs_course_id ON recognition_logs (course_id);
    CREATE INDEX IF NOT EXISTS ix_recognition_logs_timestamp ON recognition_logs (timestamp);
    """)


def downgrade():
    # Drop recognition logs indexes if they exist
    op.execute("""
    DROP INDEX IF EXISTS ix_recognition_logs_timestamp;
    DROP INDEX IF EXISTS ix_recognition_logs_course_id;
    DROP INDEX IF EXISTS ix_recognition_logs_user_id;
    """)

    # Drop FK and index on face_encodings if they exist
    op.execute("""
    DO $$
    BEGIN
        IF EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.constraint_name = 'fk_face_encodings_user_id_users_user_id'
        ) THEN
            ALTER TABLE face_encodings DROP CONSTRAINT fk_face_encodings_user_id_users_user_id;
        END IF;
    END
    $$;
    DROP INDEX IF EXISTS ix_face_encodings_user_id;
    """)

    # Drop unique indexes on users if they exist
    op.execute("""
    DROP INDEX IF EXISTS uq_users_phone;
    DROP INDEX IF EXISTS uq_users_email;
    DROP INDEX IF EXISTS uq_users_user_id;
    """)
