import logging

from fastapi import APIRouter, BackgroundTasks, HTTPException, status

from app.schemas import SignupRequest, SignupResponse
from app.services import signup_service

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["signup"])


@router.post("/signup", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
def signup(req: SignupRequest, background: BackgroundTasks) -> SignupResponse:
    try:
        result = signup_service.register(req)
    except signup_service.SignupError as exc:
        log.warning("Sign-up refused for %s / parent %s: %s", req.child.email, req.parent.whatsapp, exc)
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    # AI profile + consent messages happen after we respond, so the form feels instant.
    background.add_task(signup_service.onboard, result.parent_ids)
    return result
