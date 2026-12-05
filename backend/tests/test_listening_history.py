from uuid import uuid4

from fastapi.testclient import TestClient

from .utils import admin_headers, create_user_client, seed_track


def record(
    client: TestClient,
    headers: dict[str, str],
    track_id,
    *,
    idempotency_key: str | None = None,
):
    payload = {"track_id": str(track_id)}
    if idempotency_key is not None:
        payload["idempotency_key"] = idempotency_key
    return client.post("/api/listening-history", json=payload, headers=headers)


def test_history_requires_authentication(client: TestClient):
    assert client.get("/api/listening-history").status_code == 401
    assert (
        client.post(
            "/api/listening-history",
            json={"track_id": str(uuid4())},
        ).status_code
        == 401
    )


def test_recording_history_requires_csrf(client: TestClient, db_session):
    track = seed_track(db_session, "Quiet")
    admin_headers(client)

    response = client.post(
        "/api/listening-history",
        json={"track_id": str(track.id)},
    )

    assert response.status_code == 403


def test_record_history_uses_server_metadata(client: TestClient, db_session):
    track = seed_track(db_session, "Halfway There", duration_seconds=240)
    headers = admin_headers(client)

    response = record(client, headers, track.id)

    assert response.status_code == 201
    entry = response.json()
    assert entry["track_id"] == str(track.id)
    assert entry["title"] == "Halfway There"
    assert entry["artist_name"] == "Test Artist"
    assert entry["duration_seconds"] == 240
    assert entry["is_available"] is True
    assert entry["played_at"].endswith(("Z", "+00:00"))

    timeline = client.get("/api/listening-history")
    assert timeline.status_code == 200
    assert timeline.json()["total"] == 1
    assert timeline.json()["items"][0]["id"] == entry["id"]


def test_history_is_idempotent_for_one_playback(client: TestClient, db_session):
    track = seed_track(db_session, "Once Only")
    headers = admin_headers(client)

    first = record(client, headers, track.id, idempotency_key="playback-1")
    second = record(client, headers, track.id, idempotency_key="playback-1")

    assert first.status_code == 201
    assert second.status_code == 200
    assert second.json()["id"] == first.json()["id"]
    assert client.get("/api/listening-history").json()["total"] == 1


def test_repeated_listens_create_separate_events(client: TestClient, db_session):
    track = seed_track(db_session, "Again")
    headers = admin_headers(client)

    first = record(client, headers, track.id, idempotency_key="playback-1")
    second = record(client, headers, track.id, idempotency_key="playback-2")

    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] != second.json()["id"]
    assert client.get("/api/listening-history").json()["total"] == 2


def test_history_is_newest_first_and_paginated(client: TestClient, db_session):
    headers = admin_headers(client)
    created = []
    for index in range(22):
        track = seed_track(db_session, f"Track {index:02d}")
        response = record(
            client,
            headers,
            track.id,
            idempotency_key=f"playback-{index}",
        )
        assert response.status_code == 201
        created.append(response.json()["id"])

    first_page = client.get("/api/listening-history").json()
    second_page = client.get("/api/listening-history?page=2").json()

    assert first_page["page"] == 1
    assert first_page["page_size"] == 20
    assert first_page["total"] == 22
    assert first_page["total_pages"] == 2
    assert len(first_page["items"]) == 20
    assert len(second_page["items"]) == 2
    assert first_page["items"][0]["id"] == created[-1]
    assert second_page["items"][-1]["id"] == created[0]


def test_history_is_isolated_per_user(client: TestClient, db_session):
    track = seed_track(db_session, "Private Spin")
    admin = admin_headers(client)
    listener, listener_headers = create_user_client(client, admin)

    assert listener_headers
    record(client, admin, track.id, idempotency_key="admin-playback")

    assert client.get("/api/listening-history").json()["total"] == 1
    assert listener.get("/api/listening-history").json()["total"] == 0

    record(listener, listener_headers, track.id, idempotency_key="listener-play")
    listener_items = listener.get("/api/listening-history").json()["items"]
    assert len(listener_items) == 1
    assert listener_items[0]["id"] != (client.get("/api/listening-history").json()["items"][0]["id"])


def test_history_survives_track_deletion(client: TestClient, db_session):
    track = seed_track(db_session, "Lasting Memory")
    headers = admin_headers(client)
    response = record(client, headers, track.id, idempotency_key="last-play")
    assert response.status_code == 201

    db_session.delete(track)
    db_session.commit()

    timeline = client.get("/api/listening-history").json()
    assert timeline["total"] == 1
    entry = timeline["items"][0]
    assert entry["title"] == "Lasting Memory"
    assert entry["artist_name"] == "Test Artist"
    assert entry["is_available"] is False


def test_record_rejects_unavailable_or_missing_track(client: TestClient, db_session):
    headers = admin_headers(client)
    unavailable = seed_track(db_session, "Out of Print", is_available=False)

    assert record(client, headers, unavailable.id).status_code == 404
    assert record(client, headers, uuid4()).status_code == 404


def test_record_validates_payload(client: TestClient):
    headers = admin_headers(client)

    assert (
        client.post(
            "/api/listening-history",
            json={"track_id": "not-a-uuid"},
            headers=headers,
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/listening-history",
            json={},
            headers=headers,
        ).status_code
        == 422
    )
