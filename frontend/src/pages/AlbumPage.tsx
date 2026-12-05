import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { ApiError, getAlbum } from "../api";
import { CatalogTrackList } from "../components/CatalogTrackList";

function readPage(value: string | null): number {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function AlbumPage() {
  const { albumId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = readPage(searchParams.get("page"));
  const albumQuery = useQuery({
    queryKey: ["album", albumId, page],
    queryFn: () => getAlbum(albumId, page),
    enabled: Boolean(albumId),
    placeholderData: keepPreviousData,
  });
  const album = albumQuery.data;
  const tracks = album?.tracks.items ?? [];

  function changePage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    if (nextPage > 1) {
      next.set("page", String(nextPage));
    } else {
      next.delete("page");
    }
    setSearchParams(next);
  }

  if (albumQuery.isLoading) {
    return (
      <section className="page">
        <p className="muted">Opening the album…</p>
      </section>
    );
  }
  if (albumQuery.isError) {
    const missing = albumQuery.error instanceof ApiError &&
      albumQuery.error.status === 404;
    return (
      <section className="page">
        <div className="panel catalog-empty" role="status">
          <span className="eyebrow">Catalog / Album</span>
          <h1>{missing ? "Album not found." : "Album page unavailable."}</h1>
          <Link className="button button-quiet" to="/library">
            Back to the library
          </Link>
        </div>
      </section>
    );
  }
  if (!album) {
    return null;
  }

  return (
    <section className="page catalog-detail-page">
      <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
        <Link to="/library">Library</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/artists/${album.artist.id}`}>{album.artist.name}</Link>
        <span aria-hidden="true">/</span>
        <span>{album.title}</span>
      </nav>
      <header className="page-header">
        <div className="page-title">
          <span className="eyebrow">Archive / Album</span>
          <h1>{album.title}</h1>
          <p className="catalog-album-artist">
            By <Link to={`/artists/${album.artist.id}`}>{album.artist.name}</Link>
          </p>
        </div>
        <div className="page-aside">
          <span className="eyebrow">Release year</span>
          <span className="mono">{album.release_year ?? "Unknown"}</span>
        </div>
      </header>

      <section className="track-index catalog-detail-tracks">
        <div className="track-index-head">
          <div>
            <span className="eyebrow">Complete album</span>
            <h2>Tracks</h2>
          </div>
          <span className="mono">{album.tracks.total} total</span>
        </div>
        {tracks.length > 0 ? (
          <CatalogTrackList
            tracks={tracks}
            page={page}
            pageSize={album.tracks.page_size}
          />
        ) : (
          <div className="panel catalog-empty">
            <p>This album has no tracks yet.</p>
          </div>
        )}
        {album.tracks.total_pages > 1 && (
          <nav className="pagination" aria-label="Album track pages">
            <button
              type="button"
              className="button button-quiet"
              onClick={() => changePage(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span className="mono">
              Page {page} / {album.tracks.total_pages}
            </span>
            <button
              type="button"
              className="button button-quiet"
              onClick={() => changePage(page + 1)}
              disabled={page >= album.tracks.total_pages}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </section>
  );
}
