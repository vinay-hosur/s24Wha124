import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api import chat, workspaces
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app import models  # noqa: F401
from app.services.stream_service import StreamNotConfigured


@pytest.fixture
def client(tmp_path, monkeypatch):
    database_file = tmp_path / "test.db"
    engine = create_engine(f"sqlite:///{database_file}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    app.state.test_session_factory = factory

    def unavailable_stream():
        raise StreamNotConfigured("Stream is disabled in the test suite.")

    def override_get_db():
        db = factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(chat, "get_stream_service", unavailable_stream)
    monkeypatch.setattr(workspaces, "stream_is_configured", lambda: False)
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    del app.state.test_session_factory
    engine.dispose()

