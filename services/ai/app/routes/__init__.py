from fastapi import APIRouter

from app.routes.chat import router as chat_router
from app.routes.chat_feedback import router as feedback_router
from app.routes.expenses import router as expenses_router
from app.routes.insights import router as insights_router
from app.routes.internal import router as internal_router
from app.routes.settlements import router as settlements_router

router = APIRouter()
router.include_router(chat_router)
router.include_router(feedback_router)
router.include_router(expenses_router)
router.include_router(insights_router)
router.include_router(internal_router)
router.include_router(settlements_router)
