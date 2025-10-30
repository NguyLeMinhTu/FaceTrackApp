# import pytest
# from httpx import AsyncClient, ASGITransport
# from app.main import app


# @pytest.mark.asyncio
# async def test_create_course_as_teacher():
#     transport = ASGITransport(app=app)
#     async with AsyncClient(transport=transport, base_url="http://test") as client:
#         # assume there is a fixture or seed that provides a valid teacher token
#         # For now, use a placeholder header - replace with real token in CI
#         headers = {"Authorization": "Bearer valid_teacher_jwt"}
#         response = await client.post("/api/v1/courses", json={"course_id": "TEST101", "name": "Test"}, headers=headers)
#         assert response.status_code in (200, 201)


# @pytest.mark.asyncio
# async def test_create_course_as_student():
#     transport = ASGITransport(app=app)
#     async with AsyncClient(transport=transport, base_url="http://test") as client:
#         headers = {"Authorization": "Bearer valid_student_jwt"}
#         response = await client.post("/api/v1/courses", json={"course_id": "TEST102", "name": "Test"}, headers=headers)
#         assert response.status_code == 403
