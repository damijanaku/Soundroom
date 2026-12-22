---
name: Write project tests
description: Use when writing or updating tests in this project, especially pytest tests under backend/tests or Vitest/Testing Library tests under frontend/src. Applies the repository's fixtures, auth helpers, test naming, mocking, and verification commands.
---

# Write project tests

Read `AGENTS.md` first. Tests should prove behavior, not implementation details, and
must be deterministic and offline.

## Backend (pytest)

Location and naming:

- Files: `backend/tests/test_<feature>.py`
- Functions: `test_<behavior>()`
- Shared fixtures: `backend/tests/conftest.py`
- Auth helpers: `login()` and `auth_headers()` in `backend/tests/utils.py`

Use the existing fixtures:

- `client`: `TestClient` with the app dependency overridden.
- `db_session`: SQLAlchemy session against the in-memory SQLite test database.
- The database is reset automatically before each test by `reset_database`.

Typical test structure:

```python
from fastapi.testclient import TestClient

from .utils import auth_headers, login


def test_feature_requires_authentication(client: TestClient):
    assert client.get("/api/feature").status_code == 401


def test_feature_success(client: TestClient):
    response = login(client)
    assert response.status_code == 200
    headers = auth_headers(response.json()["csrf_token"])

    created = client.post("/api/feature", json={"name": "Example"}, headers=headers)

    assert created.status_code == 201
    assert created.json()["name"] == "Example"
```

For database setup, create models directly with `db_session`, commit them, and use
unique IDs (`uuid4()`) as the production models do. Reuse existing seed helpers if a
test module already has them.

Always cover:

- authentication (`401`);
- CSRF on mutations (`403`);
- role restrictions (`403`);
- ownership / not found (`404`);
- validation (`422`);
- the happy path and at least one meaningful edge case.

Mock `yt-dlp`, FFmpeg, Last.fm, and Ollama. Never make real network calls in tests.

Run:

```bash
cd backend && ruff check . && pytest
```

To run one file or test:

```bash
cd backend && pytest tests/test_feature.py -q
cd backend && pytest tests/test_feature.py::test_feature_success -q
```

## Frontend (Vitest + Testing Library)

Location and naming:

- Files: `frontend/src/<unit>.test.ts` or `frontend/src/<component>.test.tsx`.
- Config: `frontend/vitest.config.ts`, setup in `frontend/src/test/setup.ts`.
- Use `describe`, `it`, `expect`, `vi`, `render`, `screen`, `fireEvent`, and `waitFor`
  from the existing tests.

Prefer testing reducer/state logic directly (see `frontend/src/playerState.test.ts`)
and use Testing Library for user-visible behavior (see `frontend/src/player.test.tsx`).
Wrap components that need routing in `MemoryRouter` and components that use queries
in a `QueryClientProvider` with retries disabled.

Assert on accessible text, roles, labels, and visible output. Avoid snapshot tests
and implementation-detail assertions.

Run:

```bash
cd frontend && npm test
cd frontend && npm run lint
```

## Checklist before claiming tests pass

- [ ] Both suites run successfully, or the environment limitation is stated.
- [ ] New behavior has a regression test.
- [ ] Existing tests were not weakened just to make them pass.
- [ ] No test depends on the real time, network, local `.env`, or execution order.

Report the exact commands you ran and their outcomes in the final summary.
