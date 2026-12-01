from types import SimpleNamespace

from sqlalchemy import select

from app.core.security import hash_secret
from app.models.session import UserSession
from app.models.user import User
from app.models.workspace import WorkspaceInviteCode

PASSWORD = "correct horse battery staple 42"


def register(client, name: str, email: str):
    response = client.post("/api/v1/auth/register", json={"name": name, "email": email, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return response.json()


def test_registration_creates_hashed_password_and_persistent_cookie_session(client):
    response = client.post("/api/v1/auth/register", json={"name": "Vinay", "email": "vinay@example.com", "password": PASSWORD})
    assert response.status_code == 201
    assert "httponly" in response.headers.get("set-cookie", "").lower()
    user = response.json()
    cookie = client.cookies.get("sahakarya_session")
    assert cookie
    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["id"] == user["id"]

    db = client.app.state.test_session_factory()
    try:
        saved_user = db.scalar(select(User).where(User.email == "vinay@example.com"))
        saved_session = db.scalar(select(UserSession).where(UserSession.token_hash == hash_secret(cookie)))
        assert saved_user is not None and saved_user.password_hash != PASSWORD
        assert saved_session is not None and saved_session.token_hash != cookie
    finally:
        db.close()


def test_login_session_and_logout(client):
    register(client, "Vinay", "vinay@example.com")
    client.post("/api/v1/auth/logout")
    assert client.get("/api/v1/auth/me").status_code == 401
    login = client.post("/api/v1/auth/login", json={"email": "vinay@example.com", "password": PASSWORD})
    assert login.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 200
    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


def test_workspace_invitation_and_membership_access(client):
    register(client, "Vinay", "vinay@example.com")
    workspace = client.post("/api/v1/workspaces", json={"name": "Limitless", "description": "Build together."})
    assert workspace.status_code == 201
    workspace_id = workspace.json()["id"]
    code_response = client.post(f"/api/v1/workspaces/{workspace_id}/invite-code")
    assert code_response.status_code == 200
    code = code_response.json()["code"]

    db = client.app.state.test_session_factory()
    try:
        invitation = db.scalar(select(WorkspaceInviteCode))
        assert invitation is not None
        assert invitation.code_hash == hash_secret(code.replace("-", ""))
        assert code not in invitation.code_hash
    finally:
        db.close()

    register(client, "Shashank", "shashank@example.com")
    joined = client.post("/api/v1/workspaces/join", json={"code": code.lower()})
    assert joined.status_code == 200
    assert joined.json()["id"] == workspace_id
    assert len(client.get(f"/api/v1/workspaces/{workspace_id}/members").json()) == 2

    register(client, "Asha", "asha@example.com")
    denied = client.get(f"/api/v1/workspaces/{workspace_id}")
    assert denied.status_code == 403
    assert client.post(f"/api/v1/workspaces/{workspace_id}/chat-channel").status_code == 403


def test_project_create_edit_and_chat_access(client):
    register(client, "Vinay", "vinay@example.com")
    workspace = client.post("/api/v1/workspaces", json={"name": "Limitless"}).json()
    project_response = client.post(
        f"/api/v1/workspaces/{workspace['id']}/projects",
        json={"name": "SAHAKARYA Development", "description": "Build the MVP."},
    )
    assert project_response.status_code == 201
    project = project_response.json()
    edited = client.patch(f"/api/v1/projects/{project['id']}", json={"description": "Ship the collaboration MVP."})
    assert edited.status_code == 200
    assert edited.json()["description"] == "Ship the collaboration MVP."

    code = client.post(f"/api/v1/workspaces/{workspace['id']}/invite-code").json()["code"]
    register(client, "Shashank", "shashank@example.com")
    client.post("/api/v1/workspaces/join", json={"code": code})
    assert client.get(f"/api/v1/projects/{project['id']}").status_code == 200
    assert client.post(f"/api/v1/projects/{project['id']}/chat-channel").status_code == 503  # credentials absent in test config

    register(client, "Asha", "asha@example.com")
    assert client.get(f"/api/v1/projects/{project['id']}").status_code == 403
    assert client.post(f"/api/v1/projects/{project['id']}/chat-channel").status_code == 403


def test_stream_token_endpoint_uses_mocked_server_client(client, monkeypatch):
    register(client, "Vinay", "vinay@example.com")
    from app.api import chat

    fake = SimpleNamespace(issue_token=lambda user_id, name: f"signed:{user_id}:{name}")
    monkeypatch.setattr(chat, "get_stream_service", lambda: fake)
    monkeypatch.setattr(chat, "get_settings", lambda: SimpleNamespace(stream_api_key="public-key", stream_api_secret="server-only"))
    response = client.get("/api/v1/chat/token")
    assert response.status_code == 200
    data = response.json()
    assert data["api_key"] == "public-key"
    assert data["token"].startswith("signed:")
    assert "secret" not in data

