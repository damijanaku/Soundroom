import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { ApiError, getArtist } from "../api";
import { CatalogTrackList } from "../components/CatalogTrackList";

function readPage(value: string | null): number {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function ArtistPage() {
  const { artistId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = readPage(searchParams.get("page"));
  const artistQuery = useQuery({
    queryKey: ["artist", artistId, page],
    queryFn: () => getArtist(artistId, page),
    enabled: Boolean(artistId),
    placeholderData: keepPreviousData,
  });
  const artist = artistQuery.data;
  const tracks = artist?.tracks.items ?? [];

  function changePage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    if (nextPage > 1) {
      next.set("page", String(nextPage));
    } else {
      next.delete("page");
    }
    setSearchParams(next);
  }

  if (artistQuery.isLoading) {
    return (
      <section className="page">
        <p className="muted">Opening the artist page…</p>
      </section>
    );
  }
  if (artistQuery.isError) {
    const missing = artistQuery.error instanceof ApiError &&
      artistQuery.error.status === 404;
    return (
      <section className="page">
        <div className="panel catalog-empty" role="status">
          <span className="eyebrow">Catalog / Artist</span>
          <h1>{missing ? "Artist not found." : "Artist page unavailable."}</h1>
          <Link className="button button-quiet" to="/library">
            Back to the library
          </Link>
        </div>
      </section>
    );
  }
  if (!artist) {
    return null;
  }

  return (
    <section className="page catalog-detail-page">
      <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
        <Link to="/library">Library</Link>
        <span aria-hidden="true">/</span>
        <span>{artist.name}</span>
      </nav>
      <header className="page-header">
        <div className="page-title">
          <span className="eyebrow">Archive / Artist</span>
          <h1>{artist.name}</h1>
        </div>
        <div className="page-aside">
          <span className="eyebrow">Catalog</span>
          <span className="mono">
            {artist.tracks.total}{" "}
            {artist.tracks.total === 1 ? "recording" : "recordings"}
          </span>
        </div>
      </header>

      <section className="catalog-albums">
        <div className="track-index-head">
          <div>
            <span className="eyebrow">Discography</span>
            <h2>Albums</h2>
          </div>
        </div>
        {artist.albums.length > 0 ? (
          <ul className="catalog-album-grid">
            {artist.albums.map((album) => (
              <li key={album.id}>
                <Link
                  className="catalog-album-card"
                  to={`/albums/${album.id}`}
                >
                  <span className="eyebrow">
                    {album.release_year ?? "Year unknown"}
                  </span>
                  <strong>{album.title}</strong>
                  <span className="mono">
                    {album.track_count}{" "}
                    {album.track_count === 1 ? "track" : "tracks"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="catalog-filter-note">
            No albums are listed for this artist yet.
          </p>
        )}
      </section>

      <section className="track-index catalog-detail-tracks">
        <div className="track-index-head">
          <div>
            <span className="eyebrow">All recordings</span>
            <h2>Tracks</h2>
          </div>
          <span className="mono">
            {artist.tracks.total} total
          </span>
        </div>
        {tracks.length > 0 ? (
          <CatalogTrackList
            tracks={tracks}
            page={page}
            pageSize={artist.tracks.page_size}
          />
        ) : (
          <div className="panel catalog-empty">
            <p>No tracks are listed for this artist yet.</p>
          </div>
        )}
        {artist.tracks.total_pages > 1 && (
          <nav className="pagination" aria-label="Artist track pages">
            <button
              type="button"
              className="button button-quiet"
              onClick={() => changePage(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span className="mono">
              Page {page} / {artist.tracks.total_pages}
            </span>
            <button
              type="button"
              className="button button-quiet"
              onClick={() => changePage(page + 1)}
              disabled={page >= artist.tracks.total_pages}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </section>
  );
}
