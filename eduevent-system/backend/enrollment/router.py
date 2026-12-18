from fastapi import APIRouter

router = APIRouter()


@router.get("/test")
def test_enrollment():
    return {"msg": "Enrollment Team is ready!"}