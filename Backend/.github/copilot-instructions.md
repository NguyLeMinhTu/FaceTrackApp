## Copilot / AI agent instructions for FACETRACK Backend

This file is a concise, actionable guide to help AI coding agents be immediately productive in the `Backend/` FastAPI project.

- Target audience: contributors making small-to-medium code changes, feature additions, or bug fixes to the FastAPI backend that integrates DeepFace and YOLOv8 and stores embeddings in PostgreSQL (pgvector).

Key points to grasp quickly:

- Big picture
  - FastAPI app lives under `app/` with entrypoint `app/main.py`.
  - Business logic is grouped under `app/services/` (e.g., `face_recognition.py`, `auth.py`, `user.py`).
  - HTTP routes are under `app/api/routers/` (e.g., `users.py`, `auth.py`, `recognize.py`).
  - PostgreSQL is the primary datastore. Embeddings use `pgvector` in `face_encodings` (vector length 512 as described in README).
  - Model weights live in `weights/` (important examples: `weights/deepface/vgg-face-weights.h5`, `weights/yolov8/best.pt`).

- Important project conventions and patterns
  - Primary user identity is `user_id` (VARCHAR) rather than numeric `id` in most business logic and JWT payloads. Prefer `user_id` when referencing users across services and APIs.
  - JWT payloads include `sub` (user_id) and `is_teacher` booleans; validation code is in `app/dependencies.py` (look for `get_current_user` / `get_teacher_user`).
  - Recognition matching uses cosine similarity of 512-d embeddings. Thresholds are kept in config/environment and optionally in `system_config` DB table. Search for `RECOGNITION_THRESHOLD` in `app/config.py` or in `README.md` for exact names.
  - Keep model loading lazy and avoid shipping weights changes in code patches. Paths are relative to the repo `weights/` folder.

- Integration points and external dependencies
  - PostgreSQL (requires `pgvector` extension). When adding migrations or tests that interact with DB, ensure `CREATE EXTENSION IF NOT EXISTS vector;` is applied prior to creating `face_encodings`.
  - DeepFace and ultralytics/YOLOv8 models. Code that uses them lives in `app/services/face_recognition.py` (search this file to see load/usage patterns).
  - JWT auth uses `pyjwt` and secrets are pulled from `.env` via `app/config.py`.
  - Rate limiting uses `slowapi` (look in `app/dependencies.py` for limiter wiring).

- Developer workflows (what an agent should document or run)
  - Local dev server: project uses FastAPI + Uvicorn; the entrypoint is `app/main.py`. Ensure environment variables from `.env` are available when running the server.
  - Tests: tests live in `tests/` and rely on `pytest` and `httpx` for request testing. Prefer running focused tests rather than the whole suite when iterating.
  - DB migrations: `migrations/` and `alembic` are present; follow existing Alembic conventions when adding schema changes.

- Files to inspect first for most tasks
  - `app/main.py` — app startup, DB create_all behavior, router include points.
  - `app/config.py` — env variable names used across the app (JWT secret, thresholds, DB URL).
  - `app/dependencies.py` — auth, rate-limiter, and commonly-used dependencies.
  - `app/services/face_recognition.py` — model loading, embedding extraction, anti-spoofing checks.
  - `app/api/routers/recognize.py` — request/response shape for recognition endpoints.
  - `weights/` — model paths and expected filenames.

- Concrete examples (copy/pasteable patterns to follow)
  - Use `user_id` in payloads and DB lookups (not numeric `id`). Example: JWT `sub` => `user_id` lookup in `users` table.
  - When needing an embedding vector, expect 512 dims and that DB column uses `VECTOR(512)` (pgvector). Use cosine similarity and the configured `RECOGNITION_THRESHOLD`.
  - Model weights load from `weights/deepface/vgg-face-weights.h5` and `weights/yolov8/best.pt`. If code must reference a weight, use `Path(__file__).resolve().parents[2] / 'weights' / ...` or the same repo-relative pattern used by existing service code.

- Safety and change rules for agents
  - Do not modify or commit heavy binary weights. Code changes that reference weights should use the existing relative paths.
  - Never commit secrets; `.env` is used for secrets. If tests or CI need secrets, mock or inject test-safe values.
  - Preserve public API routes (paths and JSON shapes) unless the change is explicit API versioning; update `app/api/routers/` and tests together.

- Quick debugging checklist for recognition issues
  - Confirm weights exist at `weights/...` and permissions allow read.
  - Confirm DB URL (`DATABASE_URL`) in `.env` is reachable and `vector` extension is installed.
  - Check `RECOGNITION_THRESHOLD` and `SPOOF_THRESHOLD` values in `app/config.py` or `system_config` table.
  - Reproduce with unit tests in `tests/test_recognize.py` where available (use small, fast test vectors / mocks).

- When adding or refactoring code
  - Keep service boundaries: `app/services/*` for business logic, `app/api/routers/*` for HTTP handling, `app/models/*` for ORM models, `app/schemas/*` for Pydantic shapes.
  - Add or update tests in `tests/` alongside changes (unit or integration). Prefer `httpx` test clients or direct service unit tests.

If anything here is unclear or you'd like more detail (example snippets, common TODOs, or CI/test commands), say which area to expand and I will update this file.
