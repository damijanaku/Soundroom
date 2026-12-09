export const DATA_MODEL_RESOURCE_URI = "soundroom://context/data-model";

export const dataModelContext = `# Soundroom data model

The backend is a FastAPI application backed by PostgreSQL. All API calls require
an authenticated user session; the MCP server logs in as the dedicated
Soundroom agent account using environment variables.

## Catalog
- Artist has a stable UUID and a unique normalized name.
- Album belongs to an Artist and stores its title, optional release year, and
  optional cover path.
- Track belongs to an Artist and may belong to an Album. It stores title,
  duration, source, and availability. ID3 TCON genres are saved as Tags on
  uploaded MP3 files.
- Tag names are normalized and linked to tracks through a many-to-many
  relation. A track can have zero or more tags.

## User-owned data
- UserFavorite belongs to one user and one track. Favorite reads are scoped to
  the authenticated user; writing a favorite requires the session's CSRF token.
- ListeningHistory belongs to one user and records a track snapshot plus a
  server-generated UTC timestamp. Track snapshots survive track deletion.
- Playlist belongs to one owner; playlist tracks are accessible only to that
  owner.

## Useful API routes
- GET /api/tracks?q=&page=&artist_id=&album_id=&year=&tag_ids=
- GET /api/favorites
- PUT or DELETE /api/tracks/{track_id}/favorite
- GET /api/listening-history?page=
- GET /api/artists/{artist_id}
- GET /api/albums/{album_id}

Do not pass a user ID to the API. The backend derives identity from the login
session. The MCP favorite write tool requires a track UUID returned by the API.
`;
