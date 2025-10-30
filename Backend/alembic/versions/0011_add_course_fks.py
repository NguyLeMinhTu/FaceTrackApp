"""add foreign keys for course-user-enrollments

Revision ID: 0011_add_course_fks
Revises: 0010_add_user_face_fields
Create Date: 2025-10-13 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0011_add_course_fks'
down_revision = '0010_add_user_face_fields'
branch_labels = None
depends_on = None


def upgrade():
    # Clean inconsistent data first so FK creation won't fail.
    # 1) Null out any users.class_id that doesn't exist in courses
    op.execute("""
    UPDATE users
    SET class_id = NULL
    WHERE class_id IS NOT NULL AND class_id NOT IN (SELECT course_id FROM courses);
    """)

    # 2) Remove enrollments that point to missing courses or missing users
    op.execute("""
    DELETE FROM enrollments
    WHERE course_id NOT IN (SELECT course_id FROM courses)
       OR student_id NOT IN (SELECT user_id FROM users);
    """)

    # add FK from users.class_id -> courses.course_id (cascade)
    with op.batch_alter_table('users') as batch_op:
        batch_op.create_foreign_key('fk_users_class_course', 'courses', ['class_id'], ['course_id'], ondelete='CASCADE')

    # add FKs for enrollments
    with op.batch_alter_table('enrollments') as batch_op:
        batch_op.create_foreign_key('fk_enrollments_course', 'courses', ['course_id'], ['course_id'], ondelete='CASCADE')
        batch_op.create_foreign_key('fk_enrollments_student', 'users', ['student_id'], ['user_id'], ondelete='CASCADE')


def downgrade():
    with op.batch_alter_table('enrollments') as batch_op:
        batch_op.drop_constraint('fk_enrollments_student', type_='foreignkey')
        batch_op.drop_constraint('fk_enrollments_course', type_='foreignkey')

    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_constraint('fk_users_class_course', type_='foreignkey')
