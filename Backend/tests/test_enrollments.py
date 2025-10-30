# import pytest
# from httpx import AsyncClient, ASGITransport
# from app.main import app


# @pytest.mark.asyncio
# async def test_enroll_student_success():
#     transport = ASGITransport(app=app)
#     async with AsyncClient(transport=transport, base_url="http://test") as client:
#         headers = {"Authorization": "Bearer valid_teacher_jwt"}
#         # create student and course fixtures expected in real tests
#         resp = await client.post("/api/v1/courses/TEST101/enroll", json={"user_id": "student1"}, headers=headers)
#         assert resp.status_code in (200, 201)


# @pytest.mark.asyncio
# async def test_enroll_duplicate():
#     transport = ASGITransport(app=app)
#     async with AsyncClient(transport=transport, base_url="http://test") as client:
#         headers = {"Authorization": "Bearer valid_teacher_jwt"}
#         # enrolling same student twice should be idempotent
#         await client.post("/api/v1/courses/TEST101/enroll", json={"user_id": "student1"}, headers=headers)
#         resp2 = await client.post("/api/v1/courses/TEST101/enroll", json={"user_id": "student1"}, headers=headers)
#         assert resp2.status_code in (200, 201)
