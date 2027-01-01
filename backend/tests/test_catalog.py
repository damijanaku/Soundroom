from pathlib import Path
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.models import Tag

from .utils import admin_headers, make_mp3, seed_track


@pytest.fixture
def upload_settings(tmp_path, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "media_storage_path", str(tmp_path))
    return settings


def test_catalog_requires_authentication(client: TestClient):
    assert client.get("/api/catalog/filters").status_code == 401
    assert client.get(f"/api/artists/{uuid4()}").status_code == 401
    assert client.get(f"/api/albums/{uuid4()}").status_code == 401


def test_filter_values_include_only_available_catalog_data(client, db_session):
    seed_track(
        db_session,
        "Available",
        artist_name="Visible Artist",
        album_title="Visible Album",
        release_year=2020,
        tag_names=("Jazz",),
    )
    seed_track(
        db_session,
        "Unavailable",
        artist_name="Hidden Artist",
        album_title="Hidden Album",
        release_year=1990,
        is_available=False,
        tag_names=("Metal",),
    )
    admin_headers(client)

    response = client.get("/api/catalog/filters")

    assert response.status_code == 200
    options = response.json()
    assert [item["name"] for item in options["artists"]] == ["Visible Artist"]
    assert [item["title"] for item in options["albums"]] == ["Visible Album"]
    assert options["years"] == [2020]
    assert [item["name"] for item in options["tags"]] == ["Jazz"]


def test_catalog_filters_are_intersected_before_pagination(client, db_session):
    selected = seed_track(
        db_session,
        "Selected",
        artist_name="Artist A",
        album_title="Album A",
        release_year=2020,
        tag_names=("Rock", "Indie"),
    )
    seed_track(
        db_session,
        "Wrong Year",
        artist_name="Artist A",
        album_title="Album A 2021",
        release_year=2021,
        tag_names=("Rock", "Indie"),
    )
    seed_track(
        db_session,
        "Wrong Artist",
        artist_name="Artist B",
        album_title="Album B",
        release_year=2020,
        tag_names=("Rock", "Indie"),
    )
    seed_track(
        db_session,
        "Missing Indie",
        artist_name="Artist A",
        album_title="Album A",
        release_year=2020,
        tag_names=("Rock",),
    )
    admin_headers(client)
    options = client.get("/api/catalog/filters").json()
    rock_id = next(item["id"] for item in options["tags"] if item["name"] == "Rock")
    indie_id = next(item["id"] for item in options["tags"] if item["name"] == "Indie")
    artist_id = next(item["id"] for item in options["artists"] if item["name"] == "Artist A")
    album_id = next(item["id"] for item in options["albums"] if item["title"] == "Album A")

    response = client.get(
        "/api/tracks",
        params=[
            ("artist_id", artist_id),
            ("album_id", album_id),
            ("year", 2020),
            ("tag_ids", rock_id),
            ("tag_ids", indie_id),
        ],
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == str(selected.id)
    assert set(body["items"][0]["tags"]) == {"Rock", "Indie"}


def test_conflicting_artist_album_and_empty_filters_return_no_tracks(client: TestClient, db_session):
    seed_track(
        db_session,
        "Track A",
        artist_name="Artist A",
        album_title="Album A",
        release_year=2020,
        tag_names=("Rock",),
    )
    seed_track(
        db_session,
        "Track B",
        artist_name="Artist B",
        album_title="Album B",
        release_year=2021,
        tag_names=("Pop",),
    )
    admin_headers(client)
    options = client.get("/api/catalog/filters").json()
    artist_a = next(item for item in options["artists"] if item["name"] == "Artist A")
    album_b = next(item for item in options["albums"] if item["title"] == "Album B")
    missing_tag_id = str(uuid4())

    mismatch = client.get(
        "/api/tracks",
        params={"artist_id": artist_a["id"], "album_id": album_b["id"]},
    )
    missing_tag = client.get(
        "/api/tracks",
        params={"tag_ids": missing_tag_id},
    )

    assert mismatch.status_code == 200
    assert mismatch.json()["items"] == []
    assert missing_tag.status_code == 200
    assert missing_tag.json()["items"] == []


def test_track_filter_validates_query_parameters(client: TestClient):
    admin_headers(client)

    assert client.get("/api/tracks", params={"artist_id": "not-a-uuid"}).status_code == 422
    assert client.get("/api/tracks", params={"year": 1800}).status_code == 422


def test_artist_and_album_pages_show_all_related_tracks(client, db_session):
    first = seed_track(
        db_session,
        "First Track",
        artist_name="Page Artist",
        album_title="Page Album",
        release_year=2024,
        tag_names=("Soul",),
    )
    unavailable = seed_track(
        db_session,
        "Unavailable Track",
        artist_name="Page Artist",
        album_title="Page Album",
        release_year=2024,
        is_available=False,
    )
    headers = admin_headers(client)

    filters = client.get("/api/catalog/filters").json()
    artist_id = next(item["id"] for item in filters["artists"] if item["name"] == "Page Artist")
    album_id = next(item["id"] for item in filters["albums"] if item["title"] == "Page Album")
    artist_page = client.get(f"/api/artists/{artist_id}", headers=headers)
    album_page = client.get(f"/api/albums/{album_id}", headers=headers)

    assert artist_page.status_code == 200
    artist_body = artist_page.json()
    assert artist_body["name"] == "Page Artist"
    assert artist_body["albums"][0]["title"] == "Page Album"
    assert artist_body["albums"][0]["track_count"] == 2
    assert {item["id"] for item in artist_body["tracks"]["items"]} == {
        str(first.id),
        str(unavailable.id),
    }

    assert album_page.status_code == 200
    album_body = album_page.json()
    assert album_body["release_year"] == 2024
    assert album_body["artist"]["name"] == "Page Artist"
    album_tracks = {item["title"]: item for item in album_body["tracks"]["items"]}
    assert set(album_tracks) == {"First Track", "Unavailable Track"}
    assert album_tracks["Unavailable Track"]["is_available"] is False
    assert album_tracks["First Track"]["tags"] == ["Soul"]


def test_album_tracks_are_ordered_by_disc_and_track_number(client, db_session):
    first = seed_track(db_session, "Zebra", album_title="Track Order Test")
    first.track_number = 1
    first.disc_number = 1
    second = seed_track(db_session, "Alpha", album_title="Track Order Test")
    second.track_number = 2
    second.disc_number = 1
    later_disc = seed_track(db_session, "Opening", album_title="Track Order Test")
    later_disc.track_number = 1
    later_disc.disc_number = 2
    unnumbered = seed_track(db_session, "Bonus", album_title="Track Order Test")
    db_session.commit()
    headers = admin_headers(client)
    album_id = str(first.album_id)

    response = client.get(f"/api/albums/{album_id}", headers=headers)

    assert response.status_code == 200
    tracks = response.json()["tracks"]["items"]
    assert [track["title"] for track in tracks] == ["Zebra", "Alpha", "Opening", "Bonus"]
    assert [(track["disc_number"], track["track_number"]) for track in tracks] == [
        (1, 1), (1, 2), (2, 1), (None, None)
    ]
    assert unnumbered.id == UUID(tracks[-1]["id"])


def test_missing_artist_and_album_return_404(client: TestClient):
    headers = admin_headers(client)

    assert client.get(f"/api/artists/{uuid4()}", headers=headers).status_code == 404
    assert client.get(f"/api/albums/{uuid4()}", headers=headers).status_code == 404


def test_upload_stores_normalized_tcon_genres(client, upload_settings, db_session):
    headers = admin_headers(client)
    audio = make_mp3(
        Path(upload_settings.media_storage_path) / "genres.mp3",
        genres=("Jazz", " jazz ", "Indie Rock"),
    )
    response = client.post(
        "/api/tracks",
        files={"file": ("genres.mp3", audio, "audio/mpeg")},
        headers=headers,
    )

    assert response.status_code == 201
    assert set(response.json()["tags"]) == {"Jazz", "Indie Rock"}
    assert db_session.query(Tag).count() == 2
