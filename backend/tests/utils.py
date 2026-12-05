from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from mutagen.id3 import TALB, TDRC, TIT2, TPE1
from mutagen.mp3 import MP3
from sqlalchemy import select

from app.models import Artist, Track, TrackSource
from app.text import normalize_text

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "admin-password"
LISTENER_EMAIL = "listener@example.com"
LISTENER_PASSWORD = "listener-password"

MP3_FRAME = b"\xff\xfb\x90\x64" + b"\x00" * 413


def make_mp3(
    path: Path,
    *,
    with_tags: bool = True,
    title: str = "Test Title",
    artist: str = "Test Artist",
    album: str = "Test Album",
    year: int = 2026,
) -> bytes:
    path.write_bytes(MP3_FRAME * 20)
    if with_tags:
        audio = MP3(path)
        audio.add_tags()
        audio.tags.add(TIT2(encoding=3, text=title))
        audio.tags.add(TPE1(encoding=3, text=artist))
        audio.tags.add(TALB(encoding=3, text=album))
        audio.tags.add(TDRC(encoding=3, text=str(year)))
        audio.save()
    return path.read_bytes()


def login(client, email: str = ADMIN_EMAIL, password: str = ADMIN_PASSWORD):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )


def auth_headers(csrf_token: str) -> dict[str, str]:
    return {"X-CSRF-Token": csrf_token}


def admin_headers(client) -> dict[str, str]:
    response = login(client)
    assert response.status_code == 200
    return auth_headers(response.json()["csrf_token"])


def create_user_client(
    client,
    headers: dict[str, str],
    *,
    email: str = LISTENER_EMAIL,
    password: str = LISTENER_PASSWORD,
    display_name: str = "Listener",
    role: str = "listener",
):
    response = client.post(
        "/api/admin/users",
        json={
            "email": email,
            "display_name": display_name,
            "password": password,
            "role": role,
        },
        headers=headers,
    )
    assert response.status_code == 201
    user_client = TestClient(client.app)
    login_response = login(user_client, email=email, password=password)
    assert login_response.status_code == 200
    return user_client, auth_headers(login_response.json()["csrf_token"])


def seed_track(
    db_session,
    title: str,
    *,
    artist_name: str = "Test Artist",
    duration_seconds: int = 180,
    is_available: bool = True,
) -> Track:
    normalized_artist = normalize_text(artist_name)
    artist = db_session.scalar(select(Artist).where(Artist.normalized_name == normalized_artist))
    if artist is None:
        artist = Artist(
            id=uuid4(),
            name=artist_name,
            normalized_name=normalized_artist,
        )
        db_session.add(artist)
        db_session.flush()

    track = Track(
        id=uuid4(),
        artist_id=artist.id,
        title=title,
        normalized_title=normalize_text(title),
        duration_seconds=duration_seconds,
        file_path=f"tracks/{uuid4()}.mp3",
        mime_type="audio/mpeg",
        source_type=TrackSource.upload,
        audio_sha256=(uuid4().hex + uuid4().hex),
        is_available=is_available,
    )
    db_session.add(track)
    db_session.commit()
    return track
