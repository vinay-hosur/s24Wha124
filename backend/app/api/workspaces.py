import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_workspace_for_member
from app.core.config import get_settings
from app.core.security import hash_secret
from app.db.session import get_db
from app.models.project import Project
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceInviteCode, WorkspaceMember
from app.schemas.workspace import (
    InviteCodeResponse,
    JoinWorkspaceRequest,
    WorkspaceCreate,
    WorkspaceListItem,
    WorkspaceMemberResponse,
    WorkspaceResponse,
)
from app.services.stream_service import StreamNotConfigured, StreamUnavailable, get_stream_service, stream_is_configured

router = APIRouter(prefix="/workspaces", tags=["workspaces"])

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _new_invite_code() -> str:
    raw = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(8))
    return f"{raw[:4]}-{raw[4:]}"


def _normalize_code(code: str) -> str:
    return code.replace("-", "").replace(" ", "").upper()


def _sync_workspace_channels(db: Session, workspace: Workspace) -> None:
    members = db.scalars(
        select(User).join(WorkspaceMember, WorkspaceMember.user_id == User.id).where(WorkspaceMember.workspace_id == workspace.id)
    ).all()
    member_ids = [member.id.hex for member in members]
    try:
        service = get_stream_service()
        service.ensure_channel(
            channel_id=f"ws_{workspace.id.hex}",
            title="general",
            creator_id=workspace.owner_id.hex,
            member_ids=member_ids,
        )
        projects = db.scalars(select(Project).where(Project.workspace_id == workspace.id)).all()
        for project in projects:
            service.ensure_channel(
                channel_id=f"project_{project.id.hex}",
                title=project.name,
                creator_id=project.created_by_id.hex,
                member_ids=member_ids,
            )
    except StreamUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
def create_workspace(payload: WorkspaceCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Workspace:
    workspace = Workspace(name=payload.name.strip(), description=payload.description.strip(), owner_id=user.id)
    db.add(workspace)
    db.flush()
    db.add(WorkspaceMember(workspace_id=workspace.id, user_id=user.id, role="owner"))
    db.commit()
    db.refresh(workspace)
    return workspace


@router.get("", response_model=list[WorkspaceListItem])
def list_workspaces(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[dict]:
    rows = db.execute(
        select(Workspace, WorkspaceMember.role)
        .join(WorkspaceMember, WorkspaceMember.workspace_id == Workspace.id)
        .where(WorkspaceMember.user_id == user.id)
        .order_by(Workspace.created_at)
    ).all()
    return [{**{key: getattr(workspace, key) for key in ("id", "name", "description", "owner_id", "created_at", "updated_at")}, "role": role} for workspace, role in rows]


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
def get_workspace(workspace_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Workspace:
    workspace, _ = get_workspace_for_member(db, user.id, workspace_id)
    return workspace


@router.get("/{workspace_id}/members", response_model=list[WorkspaceMemberResponse])
def list_members(workspace_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[dict]:
    get_workspace_for_member(db, user.id, workspace_id)
    rows = db.execute(
        select(User, WorkspaceMember.role, WorkspaceMember.joined_at)
        .join(WorkspaceMember, WorkspaceMember.user_id == User.id)
        .where(WorkspaceMember.workspace_id == workspace_id)
        .order_by(WorkspaceMember.joined_at)
    ).all()
    return [{"id": member.id, "name": member.name, "email": member.email, "role": role, "joined_at": joined_at} for member, role, joined_at in rows]


@router.post("/{workspace_id}/invite-code", response_model=InviteCodeResponse)
def generate_invite_code(workspace_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> InviteCodeResponse:
    workspace, _ = get_workspace_for_member(db, user.id, workspace_id)
    if workspace.owner_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the workspace owner can generate an invitation code.")
    now = datetime.now(timezone.utc)
    active_codes = db.scalars(
        select(WorkspaceInviteCode).where(
            WorkspaceInviteCode.workspace_id == workspace_id,
            WorkspaceInviteCode.revoked_at.is_(None),
        )
    ).all()
    for invite in active_codes:
        invite.revoked_at = now
    code = _new_invite_code()
    expires_at = now + timedelta(days=14)
    db.add(
        WorkspaceInviteCode(
            workspace_id=workspace.id,
            created_by_id=user.id,
            code_hash=hash_secret(_normalize_code(code)),
            expires_at=expires_at,
        )
    )
    db.commit()
    return InviteCodeResponse(code=code, expires_at=expires_at)


@router.post("/join", response_model=WorkspaceResponse)
def join_workspace(payload: JoinWorkspaceRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Workspace:
    now = datetime.now(timezone.utc)
    invite = db.scalar(
        select(WorkspaceInviteCode).where(
            WorkspaceInviteCode.code_hash == hash_secret(_normalize_code(payload.code)),
            WorkspaceInviteCode.revoked_at.is_(None),
        )
    )
    if invite is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This invitation code is invalid or has been replaced.")
    expires_at = invite.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= now:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This invitation code has expired.")

    workspace = db.get(Workspace, invite.workspace_id)
    if workspace is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The invited workspace no longer exists.")
    membership = db.scalar(
        select(WorkspaceMember).where(WorkspaceMember.workspace_id == workspace.id, WorkspaceMember.user_id == user.id)
    )
    if membership is None:
        db.add(WorkspaceMember(workspace_id=workspace.id, user_id=user.id, role="member"))
        db.commit()
    else:
        db.commit()

    if stream_is_configured():
        _sync_workspace_channels(db, workspace)
    db.refresh(workspace)
    return workspace

