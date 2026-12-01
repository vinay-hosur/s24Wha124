import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_workspace_for_member
from app.core.config import get_settings
from app.db.session import get_db
from app.models.project import Project
from app.models.user import User
from app.models.workspace import WorkspaceMember
from app.schemas.chat import ChatChannelResponse, ChatTokenResponse, StreamIdentity
from app.services.stream_service import StreamNotConfigured, StreamUnavailable, get_stream_service

router = APIRouter(prefix="/chat", tags=["chat"])
channel_router = APIRouter(tags=["chat"])


def _service_or_http_error():
    try:
        return get_stream_service()
    except StreamNotConfigured as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except StreamUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get("/token", response_model=ChatTokenResponse)
def chat_token(user: User = Depends(get_current_user)) -> ChatTokenResponse:
    service = _service_or_http_error()
    settings = get_settings()
    user_id = user.id.hex
    try:
        token = service.issue_token(user_id=user_id, name=user.name)
    except StreamUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return ChatTokenResponse(api_key=settings.stream_api_key, token=token, user=StreamIdentity(id=user_id, name=user.name))


@channel_router.post("/workspaces/{workspace_id}/chat-channel", response_model=ChatChannelResponse)
def workspace_channel(workspace_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> ChatChannelResponse:
    workspace, _ = get_workspace_for_member(db, user.id, workspace_id)
    service = _service_or_http_error()
    member_ids = list(
        db.scalars(select(WorkspaceMember.user_id).where(WorkspaceMember.workspace_id == workspace.id))
    )
    try:
        service.ensure_channel(
            channel_id=f"ws_{workspace.id.hex}",
            title="general",
            creator_id=workspace.owner_id.hex,
            member_ids=[member_id.hex for member_id in member_ids],
        )
    except StreamUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return ChatChannelResponse(channel_id=f"ws_{workspace.id.hex}", title="general", kind="workspace", workspace_id=workspace.id)


@channel_router.post("/projects/{project_id}/chat-channel", response_model=ChatChannelResponse)
def project_channel(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> ChatChannelResponse:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    workspace, _ = get_workspace_for_member(db, user.id, project.workspace_id)
    service = _service_or_http_error()
    member_ids = list(
        db.scalars(select(WorkspaceMember.user_id).where(WorkspaceMember.workspace_id == workspace.id))
    )
    channel_id = f"project_{project.id.hex}"
    try:
        service.ensure_channel(
            channel_id=channel_id,
            title=project.name,
            creator_id=project.created_by_id.hex,
            member_ids=[member_id.hex for member_id in member_ids],
        )
    except StreamUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return ChatChannelResponse(
        channel_id=channel_id,
        title=project.name,
        kind="project",
        workspace_id=workspace.id,
        project_id=project.id,
    )

