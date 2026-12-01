import uuid

from pydantic import BaseModel


class StreamIdentity(BaseModel):
    id: str
    name: str


class ChatTokenResponse(BaseModel):
    api_key: str
    token: str
    user: StreamIdentity


class ChatChannelResponse(BaseModel):
    channel_type: str = "messaging"
    channel_id: str
    title: str
    kind: str
    workspace_id: uuid.UUID
    project_id: uuid.UUID | None = None

