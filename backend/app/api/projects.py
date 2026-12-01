import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_workspace_for_member
from app.db.session import get_db
from app.models.project import Project
from app.models.user import User
from app.models.workspace import Workspace
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate

router = APIRouter(tags=["projects"])


@router.post("/workspaces/{workspace_id}/projects", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(workspace_id: uuid.UUID, payload: ProjectCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Project:
    get_workspace_for_member(db, user.id, workspace_id)
    project = Project(
        workspace_id=workspace_id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        created_by_id=user.id,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/workspaces/{workspace_id}/projects", response_model=list[ProjectResponse])
def list_projects(workspace_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[Project]:
    get_workspace_for_member(db, user.id, workspace_id)
    return list(db.scalars(select(Project).where(Project.workspace_id == workspace_id).order_by(Project.created_at)))


@router.get("/projects/{project_id}", response_model=ProjectResponse)
def get_project(project_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    get_workspace_for_member(db, user.id, project.workspace_id)
    return project


@router.patch("/projects/{project_id}", response_model=ProjectResponse)
def update_project(project_id: uuid.UUID, payload: ProjectUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    get_workspace_for_member(db, user.id, project.workspace_id)
    changes = payload.model_dump(exclude_unset=True)
    for field, value in changes.items():
        if value is not None:
            setattr(project, field, value.strip() if isinstance(value, str) else value)
    db.commit()
    db.refresh(project)
    return project

