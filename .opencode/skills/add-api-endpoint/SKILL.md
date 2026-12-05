---
name: Add API endpoint
description: Use when adding or changing a FastAPI endpoint in this project (new router, schema, query, authentication/role check, CSRF, DB access, or frontend API client call). Covers the backend router -> schema -> main.py registration -> pytest workflow and the matching frontend client/types changes.
---

# Add a backend API endpoint

Follow the existing FastAPI structure. Read `AGENTS.md`, the relevant user story in
`docs/05-uporabniske-zgodbe.md`, and any related ADR before changing the API.

## 1. Define the contract first

Write down method, path, request body/query parameters, response shape, status codes,
required role, and error cases. Keep the path under `/api/...`.

## 2. Add or extend Pydantic schemas

Edit `backend/app/schemas.py`.

- Response models use explicit fields and `model_config = ConfigDict(from_attributes=True)`
  only when returning ORM objects directly.
- Use `Field(...)` constraints and `field_validator` for trimming/normalization.
- Reuse existing enums such as `UserRole`, `TrackSource`, and `RipJobStatus`.
- Do not expose password hashes, session tokens, or other secrets.

## 3. Implement the router

Put feature routes in `backend/app/routers/<feature>.py`:

```python
router = APIRouter(prefix="/api/<feature>", tags=["<feature>"])
```

Use the existing dependency patterns from `backend/app/deps.py`:

- Read-only authenticated route: `AuthContext = Depends(get_current_auth)`
- Mutating route: also add `AuthContext = Depends(require_csrf)` and require the
  `X-CSRF-Token` header.
- Admin-only route: `Depends(require_roles(UserRole.admin))`
- Editor/admin route: `Depends(require_roles(UserRole.editor, UserRole.admin))`
- Database session: `Session = Depends(get_db)`

For mutations, call `db.add`, `db.commit`, and `db.refresh`/reload as appropriate.
Return `404` for missing or not-owned resources; do not leak whether another user's
resource exists. Use `HTTPException` with a clear `detail`.

## 4. Register the router

Add the module to the imports in `backend/app/main.py` and call
`app.include_router(<module>.router)`. Keep registration order consistent with the
surrounding code.

## 5. Update models only when necessary

If the endpoint needs new persistence, update `backend/app/models.py`. A schema-only
change does not need a migration. Any migration is a protected change: ask the user
before creating files in `backend/alembic/versions/`.

## 6. Add backend tests

Create/extend `backend/tests/test_<feature>.py`. Cover at least:

- success response and shape;
- unauthenticated request -> `401`;
- missing CSRF token on a mutation -> `403`;
- forbidden role -> `403`;
- not found / not owned -> `404`;
- validation errors -> `422`;
- one meaningful edge case for the feature logic.

Use `TestClient`, the `client`/`db_session` fixtures, and helpers from
`backend/tests/utils.py`. Mock external services; tests must not call Last.fm,
YouTube, Ollama, or the network.

## 7. Update the frontend contract when used by the UI

- Add/extend types in `frontend/src/types.ts`.
- Add the request helper in `frontend/src/api.ts`; reuse the shared `request<T>()`
  so cookies, JSON content type, CSRF, and `ApiError` stay consistent.
- Wire the call into the page with `useQuery`/`useMutation` and invalidate the
  relevant query keys after mutations.

## 8. Verify

```bash
cd backend && ruff check . && pytest
cd frontend && npm run lint && npm test
```

If the endpoint is deployed through Vercel, remember that `/api/*` is rewritten to
the Render backend by `vercel.json`; do not change that file without approval.
