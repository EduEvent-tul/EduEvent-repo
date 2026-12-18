from fastapi import APIRouter

router = APIRouter()


@router.get("/test")
def test_notifications():
    return {"msg": "Notifications Team is ready!"}
