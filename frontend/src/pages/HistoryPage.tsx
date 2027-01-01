import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { listFavorites, listListeningHistory } from "../api";
import { PlayIcon } from "../components/playerIcons";
import { usePlayer } from "../player";
import { artStyle, formatTime, trackInitials } from "../playerVisuals";
import type { ListeningHistoryEntry, Track } from "../types";

function pageNumber(value: string | null): number {
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function formatPlayedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function playableTrack(entry: ListeningHistoryEntry): Track | null {
  if (!entry.track_id || !entry.is_available) {
    return null;
  }
  return {
    id: entry.track_id,
    title: entry.title,
    artist_name: entry.artist_name,
    album_title: entry.album_title,
    release_year: null,
    duration_seconds: entry.duration_seconds ?? 0,
    mime_type: "audio/mpeg",
    source_type: "upload",
    is_available: true,
    is_favorite: false,
    created_at: entry.played_at,
  };
}

function favoriteAwarePlayableTracks(
  entries: ListeningHistoryEntry[],
  favoriteIds: Set<string>,
): Track[] {
  return entries
    .map(playableTrack)
    .filter((track): track is Track => track !== null)
    .map((track) => ({ ...track, is_favorite: favoriteIds.has(track.id) }));
}

function favoriteTrackIds(tracks: Track[] | undefined): Set<string> {
  return new Set((tracks ?? []).map((track) => track.id));
}

function hasNoHistory(
  isLoading: boolean,
  isError: boolean,
  entries: ListeningHistoryEntry[],
) {
  return !isLoading && !isError && entries.length === 0;
}

function playHistoryEntry(
  entry: ListeningHistoryEntry,
  tracks: Track[],
  playTrack: (track: Track, queue: Track[]) => void,
) {
  const track = tracks.find((item) => item.id === entry.track_id);
  if (track) {
    playTrack(track, tracks);
  }
}

function PlayingStatus({ isPlaying }: { isPlaying: boolean }) {
  return isPlaying ? <span className="history-current mono">Playing</span> : null;
}

export function HistoryPage() {
  const { playTrack, currentTrack, state } = usePlayer();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = pageNumber(searchParams.get("page"));

  const historyQuery = useQuery({
    queryKey: ["listening-history", page],
    queryFn: () => listListeningHistory(page),
    placeholderData: keepPreviousData,
  });
  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: listFavorites,
  });

  const entries = historyQuery.data?.items ?? [];
  const total = historyQuery.data?.total ?? 0;
  const totalPages = historyQuery.data?.total_pages ?? 0;
  const favoriteIds = favoriteTrackIds(favoritesQuery.data);
  const playableTracks = favoriteAwarePlayableTracks(entries, favoriteIds);

  useEffect(() => {
    if (historyQuery.data && totalPages > 0 && page > totalPages) {
      const next = new URLSearchParams(searchParams);
      next.set("page", String(totalPages));
      setSearchParams(next, { replace: true });
    }
  }, [historyQuery.data, page, searchParams, setSearchParams, totalPages]);

  function goToPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    if (nextPage > 1) {
      next.set("page", String(nextPage));
    } else {
      next.delete("page");
    }
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className="page history-page">
      <header className="page-header">
        <div className="page-title">
          <span className="eyebrow">Archive / Listening history</span>
          <h1>Recently played</h1>
        </div>
        <div className="page-aside">
          <span className="eyebrow">Private log</span>
          <span className="mono">
            {total} {total === 1 ? "listen" : "listens"}
          </span>
        </div>
      </header>

      {historyQuery.isLoading && (
        <div className="panel">
          <p className="muted">Reading the listening log…</p>
        </div>
      )}

      {historyQuery.isError && (
        <div className="form-error" role="alert">
          Your listening history could not be loaded.
        </div>
      )}

      {hasNoHistory(historyQuery.isLoading, historyQuery.isError, entries) && (
        <div className="panel history-empty">
          <span className="eyebrow">History / Empty</span>
          <h2>No listens recorded yet.</h2>
          <p>
            A recording joins your history once you have listened to at least
            half of it.
          </p>
          <Link className="button button-primary" to="/library">
            Browse the library
          </Link>
        </div>
      )}

      {entries.length > 0 && (
        <section className="track-index history-index">
          <div className="track-index-head">
            <div>
              <span className="eyebrow">Newest first</span>
              <h2>The listening log</h2>
            </div>
            {totalPages > 1 && (
              <span className="mono">
                Page {page} / {totalPages}
              </span>
            )}
          </div>

          <ol className="history-list">
            {entries.map((entry, index) => {
              const playable = entry.is_available && entry.track_id !== null;
              const isCurrentPlayback =
                state.isPlaying &&
                currentTrack?.id === entry.track_id &&
                entries.findIndex((item) => item.track_id === entry.track_id) ===
                  index;
              return (
                <li
                  className={`history-item ${playable ? "" : "is-unavailable"}`
                    .trim()}
                  key={entry.id}
                  style={artStyle({ id: entry.track_id ?? entry.id })}
                >
                  <span className="history-number mono">
                    {String((page - 1) * 20 + index + 1).padStart(2, "0")}
                  </span>
                  <span className="track-artwork" aria-hidden="true">
                    <span>{trackInitials(entry)}</span>
                  </span>
                  <span className="history-copy">
                    <strong>{entry.title}</strong>
                    <span>
                      {entry.artist_name}
                      {entry.album_title ? ` · ${entry.album_title}` : ""}
                    </span>
                    <span className="history-time mono">
                      {formatPlayedAt(entry.played_at)}
                    </span>
                  </span>
                  {playable ? (
                    <span className="track-actions">
                      <button
                        type="button"
                        className="track-action track-action-play"
                        onClick={() =>
                          playHistoryEntry(entry, playableTracks, playTrack)
                        }
                        title="Play now"
                        aria-label={`Play ${entry.title}`}
                      >
                        <PlayIcon size={16} />
                      </button>
                      <PlayingStatus
                        isPlaying={isCurrentPlayback}
                      />
                    </span>
                  ) : (
                    <span className="history-unavailable-tag mono">
                      Unavailable ·{" "}
                      {entry.duration_seconds
                        ? formatTime(entry.duration_seconds)
                        : "—"}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {totalPages > 1 && (
            <nav className="pagination" aria-label="History pages">
              <button
                type="button"
                className="button button-quiet"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </button>
              <span className="mono">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                className="button button-quiet"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages}
              >
                Next
              </button>
            </nav>
          )}

          <p className="role-note">
            Every listen is recorded separately. Unavailable recordings keep
            their place in the log but cannot be played.
          </p>
        </section>
      )}
    </section>
  );
}
