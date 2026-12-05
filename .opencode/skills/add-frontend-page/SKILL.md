---
name: Add frontend page
description: Use when adding a new React page, route, navigation entry, or reusable component in frontend/src. Covers routing in App.tsx, role guards, navigation in AppLayout, API types/client, TanStack Query, styling, and Vitest coverage.
---

# Add a frontend page or component

Read `AGENTS.md` and the relevant user story in
`docs/05-uporabniske-zgodbe.md`. Match the existing visual language in
`frontend/src/styles.css`; do not introduce a new UI framework.

## Decide where the code belongs

- Page: `frontend/src/pages/<Name>Page.tsx`, exported as `export function <Name>Page()`.
- Reusable component: `frontend/src/components/<Name>.tsx`, exported as a named function.
- Shared type: `frontend/src/types.ts`.
- API call: `frontend/src/api.ts` using the shared `request<T>()` helper.
- Global/shared state: an existing context/provider such as `player.tsx` or `auth.tsx`.

## Add the route

Edit `frontend/src/App.tsx`:

- Public page: add `<Route path="/..." element={<...Page />} />` outside `ProtectedRoute`.
- Logged-in page: add it inside the existing `ProtectedRoute` + `AppLayout` block.
- Editor-only: put it inside `<Route element={<EditorRoute />}>`.
- Admin-only: put it inside `<Route element={<AdminRoute />}>`.

Server-side authorization still applies; route guards are only UX.

## Add navigation

Edit `frontend/src/components/AppLayout.tsx`:

- Add to `navItems` with the next index number and a label.
- Add `admin: true` for admin-only entries.
- Add to `mobileNavItems` only for primary destinations that need a bottom tab.
- Check the `moreItems`, `canEdit`, and `isAdmin` filters so unauthorized links stay hidden.

## Connect data

1. Add request/response types to `frontend/src/types.ts`.
2. Add a function to `frontend/src/api.ts` using `request<T>()`; do not hand-roll
   `fetch`, cookies, CSRF headers, or error parsing.
3. Use `useQuery` for reads and `useMutation` for writes.
4. On successful mutations, invalidate the relevant query keys, e.g.
   `queryClient.invalidateQueries({ queryKey: ["playlists"] })`.
5. Show loading, empty, error, and success states. Surface `ApiError` messages.

## Styling

Add styles to `frontend/src/styles.css`, reusing existing classes such as `page`,
`page-header`, `page-title`, `eyebrow`, and layout classes where possible. Keep the
layout responsive and usable on a narrow phone screen.

## Tests

Add `frontend/src/<Name>.test.tsx` when the page contains meaningful behavior.
Follow the `write-project-tests` skill. For routing, use `MemoryRouter`; for queries,
wrap in `QueryClientProvider` with retries disabled. Assert accessible text/roles.

## Verify

```bash
cd frontend && npm run lint && npm test
cd frontend && npm run build
```

Run the backend checks too if the page depends on a new or changed API contract.
