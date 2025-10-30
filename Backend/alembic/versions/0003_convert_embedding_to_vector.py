"""convert embedding JSON -> pgvector vector

Revision ID: 0003_convert_embedding_to_vector
Revises: 0002_constraints_indexes
Create Date: 2025-09-27 00:00:00.000000

This migration adds a new column `embedding_vector` of type VECTOR(512)
and an HNSW index for fast nearest-neighbor search. It also attempts to
create the `vector` extension if it does not exist.

IMPORTANT: This migration does NOT automatically convert existing JSON
embeddings into the VECTOR column. Converting JSON -> VECTOR reliably
often requires application-level code (read, parse, insert) and may need
to be run out-of-band (or in a safe script) to avoid complex SQL
transformations inside a transaction. See the notes below.
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0003_convert_embedding_to_vector'
down_revision = '0002_constraints_indexes'
branch_labels = None
depends_on = None


def upgrade():
    # Create pgvector extension if not present. CREATE EXTENSION may require
    # superuser privileges or to be run outside a transaction on some hosts.
    # We use IF NOT EXISTS to be idempotent; the admin may still need to run
    # this manually if the DB rejects extension creation inside a transaction.
    op.execute("CREATE EXTENSION IF NOT EXISTS vector;")

    # Add a new vector column. Use raw SQL to ensure correct pgvector type
    op.execute("ALTER TABLE face_encodings ADD COLUMN IF NOT EXISTS embedding_vector vector(512);")

    # Create an HNSW index for fast approximate nearest-neighbor search.
    # Uses cosine similarity operator class. Adjust WITH(...) params for your workload.
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS ix_face_encodings_embedding_vector
        ON face_encodings
        USING hnsw (embedding_vector vector_cosine_ops)
        WITH (m = 16, ef_construction = 200);
        """
    )

    # NOTE: We intentionally do NOT perform automatic JSON -> VECTOR conversion
    # inside this migration. Converting reliably may require reading the JSON
    # array, validating length (512), and writing a vector value. Prefer to run
    # a small application script that loads rows and writes the new column, e.g.:
    #
    #   from sqlalchemy import create_engine, text
    #   import json
    #   engine = create_engine(<DATABASE_URL>)
    #   with engine.begin() as conn:
    #       rows = conn.execute(text("SELECT id, embedding FROM face_encodings;"))
    #       for id, emb_json in rows:
    #           if emb_json is None:
    #               continue
    #           # emb_json is JSON array -> convert to SQL vector literal: '[0.1,0.2,...]'
    #           vec_literal = '[' + ','.join(map(str, emb_json)) + ']'
    #           conn.execute(text("UPDATE face_encodings SET embedding_vector = :v WHERE id = :id"), {'v': vec_literal, 'id': id})
    #
    # The above example uses SQL parameterization; depending on psycopg2 and
    # pgvector versions you may need to cast/format differently. Test on a
    # snapshot before running in production.


def downgrade():
    # Drop index and column if present. Keep the extension in place.
    op.execute("DROP INDEX IF EXISTS ix_face_encodings_embedding_vector;")
    op.execute("ALTER TABLE face_encodings DROP COLUMN IF EXISTS embedding_vector;")
