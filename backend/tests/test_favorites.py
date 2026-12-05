from uuid import uuid4

from fastapi.testclient import TestClient

from .utils import (
    admin_headers,
    create_user_client,
    seed_track,
)


def test_favorites_require_authentication(client: TestClient):
    assert client.get("/api/favorites").status_code == 401

    track_id = uuid4()
    assert client.put(f"/api/tracks/{track_id}/favorite").status_code == 401
    assert client.delete(f"/api/tracks/{track_id}/favorite").status_code == 401


def test_favorite_mutations_require_csrf(client: TestClient, db_session):
    track = seed_track(db_session, "Favorite Me")
    admin_headers(client)

    assert client.put(f"/api/tracks/{track.id}/favorite", headers={}).status_code == 403
    assert (
        client.delete(
            f"/api/tracks/{track.id}/favorite",
            headers={"X-CSRF-Token": "wrong"},
        ).status_code
        == 403
    )


def test_add_and_remove_favorite_is_idempotent(client: TestClient, db_session):
    track = seed_track(db_session, "Kept Close")
    headers = admin_headers(client)

    first = client.put(f"/api/tracks/{track.id}/favorite", headers=headers)
    second = client.put(f"/api/tracks/{track.id}/favorite", headers=headers)

    assert first.status_code == 200
    assert second.status_code == 200
    assert second.json() == {"track_id": str(track.id), "is_favorite": True}

    listing = client.get("/api/favorites")
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()] == [str(track.id)]
    assert listing.json()[0]["is_favorite"] is True

    removed = client.delete(f"/api/tracks/{track.id}/favorite", headers=headers)
    removed_again = client.delete(f"/api/tracks/{track.id}/favorite", headers=headers)

    assert removed.status_code == 200
    assert removed.json() == {"track_id": str(track.id), "is_favorite": False}
    assert removed_again.status_code == 200
    assert client.get("/api/favorites").json() == []


def test_favorites_are_isolated_per_user(client: TestClient, db_session):
    track = seed_track(db_session, "Only Mine")
    admin = admin_headers(client)
    listener, listener_headers = create_user_client(client, admin)
    assert listener_headers

    assert (
        listener.put(f"/api/tracks/{track.id}/favorite", headers=listener_headers).status_code == 200
    )

    assert [item["id"] for item in listener.get("/api/favorites").json()] == [str(track.id)]
    assert client.get("/api/favorites").json() == []

    # Another user can add the same track without seeing the first user's mark.
    client.put(f"/api/tracks/{track.id}/favorite", headers=admin)
    assert len(client.get("/api/favorites").json()) == 1
    assert len(listener.get("/api/favorites").json()) == 1


def test_favorites_exclude_unavailable_tracks(client: TestClient, db_session):
    track = seed_track(db_session, "Gone Soon")
    headers = admin_headers(client)
    client.put(f"/api/tracks/{track.id}/favorite", headers=headers)

    track.is_available = False
    db_session.commit()

    assert client.get("/api/favorites").json() == []
    response = client.put(f"/api/tracks/{track.id}/favorite", headers=headers)
    assert response.status_code == 404


def test_favorite_missing_track_returns_404(client: TestClient):
    headers = admin_headers(client)
    missing = uuid4()

    assert client.put(f"/api/tracks/{missing}/favorite", headers=headers).status_code == 404
    assert client.delete(f"/api/tracks/{missing}/favorite", headers=headers).status_code == 404


def test_favorite_invalid_track_id_returns_422(client: TestClient):
    headers = admin_headers(client)
    assert client.put("/api/tracks/not-a-uuid/favorite", headers=headers).status_code == 422


def test_track_responses_mark_current_users_favorite(client: TestClient, db_session):
    track = seed_track(db_session, "Marked")
    seed_track(db_session, "Not Marked")
    admin = admin_headers(client)
    listener, listener_headers = create_user_client(client, admin)
    listener.put(f"/api/tracks/{track.id}/favorite", headers=listener_headers)

    listener_items = listener.get("/api/tracks").json()["items"]
    by_title = {item["title"]: item for item in listener_items}
    assert by_title["Marked"]["is_favorite"] is True
    assert by_title["Not Marked"]["is_favorite"] is False

    detail = listener.get(f"/api/tracks/{track.id}").json()
    assert detail["is_favorite"] is True

    admin_detail = client.get(f"/api/tracks/{track.id}").json()
    assert admin_detail["is_favorite"] is False
