import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=1000)


class WorkspaceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class WorkspaceListItem(WorkspaceResponse):
    role: str


class WorkspaceMemberResponse(BaseModel):
    id: uuid.UUID
    name: str
    email: str
    role: str
    joined_at: datetime


class JoinWorkspaceRequest(BaseModel):
    code: str = Field(min_length=8, max_length=32)


class InviteCodeResponse(BaseModel):
    code: str
    expires_at: datetime

