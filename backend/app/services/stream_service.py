import logging
from functools import lru_cache
from typing import Iterable

from getstream import Stream
from getstream.models import ChannelInput, ChannelMemberRequest, UserRequest

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class StreamNotConfigured(RuntimeError):
    pass


class StreamUnavailable(RuntimeError):
    pass


@lru_cache(maxsize=2)
def _build_client(api_key: str, api_secret: str) -> Stream:
    return Stream(api_key=api_key, api_secret=api_secret)


def stream_is_configured() -> bool:
    settings = get_settings()
    return bool(settings.stream_api_key and settings.stream_api_secret)


class StreamService:
    def __init__(self, client: Stream):
        self.client = client

    def _run(self, operation):
        try:
            return operation()
        except Exception as exc:
            logger.warning("Stream Chat request failed (%s)", type(exc).__name__)
            raise StreamUnavailable("Stream Chat could not complete the request. Check the Stream credentials and try again.") from exc

    def issue_token(self, user_id: str, name: str) -> str:
        def operation() -> str:
            self.client.upsert_users(UserRequest(id=user_id, name=name))
            return str(self.client.create_token(user_id=user_id))

        return self._run(operation)

    def ensure_channel(self, channel_id: str, title: str, creator_id: str, member_ids: Iterable[str]) -> None:
        member_ids = list(dict.fromkeys(member_ids))

        def operation() -> None:
            channel = self.client.chat.channel("messaging", channel_id)
            channel.get_or_create(
                data=ChannelInput(created_by_id=creator_id, custom={"name": title})
            )
            channel.update_channel_partial(set={"name": title})
            if member_ids:
                for member_id in member_ids:
                    self.client.upsert_users(UserRequest(id=member_id))
                channel.update(
                    add_members=[ChannelMemberRequest(user_id=member_id) for member_id in member_ids]
                )

        self._run(operation)


def get_stream_service() -> StreamService:
    settings = get_settings()
    if not settings.stream_api_key or not settings.stream_api_secret:
        raise StreamNotConfigured("Stream Chat is not configured. Add STREAM_API_KEY and STREAM_API_SECRET to the backend .env file.")
    try:
        return StreamService(_build_client(settings.stream_api_key, settings.stream_api_secret))
    except Exception as exc:
        logger.warning("Could not initialize Stream Chat client (%s)", type(exc).__name__)
        raise StreamUnavailable("Stream Chat could not initialize. Check the Stream credentials and try again.") from exc

