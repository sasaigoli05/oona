from fastapi import APIRouter

from app.api.v1.endpoints import (
    analysis, auth, instruments, lab, organizations, participants, qualitative, studies,
)

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(organizations.router, prefix="/organization", tags=["organization"])
api_router.include_router(studies.router, prefix="/studies", tags=["studies"])
api_router.include_router(studies.sites_router, prefix="/sites", tags=["studies"])
api_router.include_router(participants.router, prefix="/participants", tags=["participants"])
api_router.include_router(instruments.router, prefix="/instruments", tags=["instruments"])
api_router.include_router(instruments.submissions_router, prefix="/submissions", tags=["instruments"])
api_router.include_router(qualitative.router, prefix="/qualitative", tags=["qualitative"])
api_router.include_router(lab.router, prefix="/lab", tags=["lab"])
api_router.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
