from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from mutagen.id3 import TALB, TCON, TDRC, TIT2, TPE1, TPOS, TRCK
from mutagen.mp3 import MP3
from sqlalchemy import select

from app.models import Album, Artist, Tag, Track, TrackSource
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
    genres: tuple[str, ...] = (),
    track_number: str | None = None,
    disc_number: str | None = None,
) -> bytes:
    path.write_bytes(MP3_FRAME * 20)
    if with_tags:
        audio = MP3(path)
        audio.add_tags()
        audio.tags.add(TIT2(encoding=3, text=title))
        audio.tags.add(TPE1(encoding=3, text=artist))
        audio.tags.add(TALB(encoding=3, text=album))
        audio.tags.add(TDRC(encoding=3, text=str(year)))
        if genres:
            audio.tags.add(TCON(encoding=3, text=list(genres)))
        if track_number is not None:
            audio.tags.add(TRCK(encoding=3, text=track_number))
        if disc_number is not None:
            audio.tags.add(TPOS(encoding=3, text=disc_number))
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
    album_title: str | None = None,
    release_year: int | None = None,
    tag_names: tuple[str, ...] = (),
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

    album = None
    if album_title is not None:
        album = db_session.scalar(
            select(Album).where(
                Album.artist_id == artist.id,
                Album.title == album_title,
            )
        )
        if album is None:
            album = Album(
                id=uuid4(),
                artist_id=artist.id,
                title=album_title,
                release_year=release_year,
            )
            db_session.add(album)
            db_session.flush()
        elif album.release_year is None and release_year is not None:
            album.release_year = release_year

    track = Track(
        id=uuid4(),
        artist_id=artist.id,
        album_id=album.id if album else None,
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
    for tag_name in tag_names:
        normalized_name = normalize_text(tag_name)
        tag = db_session.scalar(select(Tag).where(Tag.normalized_name == normalized_name))
        if tag is None:
            tag = Tag(
                id=uuid4(),
                name=tag_name,
                normalized_name=normalized_name,
            )
            db_session.add(tag)
            db_session.flush()
        track.tags.append(tag)
    db_session.commit()
    return track
