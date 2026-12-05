import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { listFavorites } from "../api";
import { FavoriteButton } from "../components/FavoriteButton";
import { PlayIcon, PlusIcon } from "../components/playerIcons";
import { usePlayer } from "../player";
import { artStyle, formatTime, trackInitials } from "../playerVisuals";
import type { Track } from "../types";

export function FavoritesPage() {
  const { playTrack, enqueue, currentTrack } = usePlayer();
  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: listFavorites,
  });

  const tracks = favoritesQuery.data ?? [];
  const totalSeconds = tracks.reduce(
    (total, track) => total + track.duration_seconds,
    0,
  );

  function playAll() {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  }

  function handleQueue(track: Track) {
    enqueue(track);
  }

  return (
    <section className="page favorites-page">
      <header className="page-header">
        <div className="page-title">
          <span className="eyebrow">Archive / Favorites</span>
          <h1>On repeat</h1>
        </div>
        <div className="page-aside">
          <span className="eyebrow">
            {tracks.length} {tracks.length === 1 ? "favorite" : "favorites"}
          </span>
          <span className="mono">
            {tracks.length > 0 ? `${formatTime(totalSeconds)} total` : "—"}
          </span>
        </div>
      </header>

      {favoritesQuery.isLoading && (
        <div className="panel">
          <p className="muted">Gathering your favorites…</p>
        </div>
      )}

      {favoritesQuery.isError && (
        <div className="form-error" role="alert">
          Your favorites could not be loaded.
        </div>
      )}

      {!favoritesQuery.isLoading && !favoritesQuery.isError && tracks.length === 0 && (
        <div className="panel favorites-empty">
          <span className="eyebrow">Favorites / Empty</span>
          <h2>Nothing marked yet.</h2>
          <p>
            Tap the heart beside any recording in the library or the player,
            and it will wait for you here.
          </p>
          <Link className="button button-primary" to="/library">
            Browse the library
          </Link>
        </div>
      )}

      {tracks.length > 0 && (
        <section className="track-index">
          <div className="track-index-head">
            <div>
              <span className="eyebrow">Private shelf</span>
              <h2>Your favorites</h2>
            </div>
            <button
              type="button"
              className="button button-primary button-small"
              onClick={playAll}
            >
              Play all
            </button>
          </div>

          <ol className="track-list">
            {tracks.map((track, index) => (
              <li
                className={
                  currentTrack?.id === track.id ? "is-current-track" : undefined
                }
                key={track.id}
                style={artStyle(track)}
              >
                <button
                  type="button"
                  className="track-play-surface"
                  onClick={() => playTrack(track, tracks)}
                  aria-label={`Play ${track.title}`}
                >
                  <span className="track-number mono">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="track-artwork" aria-hidden="true">
                    <span>{trackInitials(track)}</span>
                  </span>
                  <span className="track-main">
                    <strong>{track.title}</strong>
                    <span>
                      {track.artist_name}
                      {track.album_title ? ` · ${track.album_title}` : ""}
                    </span>
                  </span>
                  <span className="track-duration mono">
                    {formatTime(track.duration_seconds)}
                  </span>
                </button>
                <span className="track-actions">
                  <button
                    type="button"
                    className="track-action track-action-play"
                    onClick={() => playTrack(track, tracks)}
                    title="Play now"
                    aria-label={`Play ${track.title}`}
                  >
                    <PlayIcon size={16} />
                  </button>
                  <button
                    type="button"
                    className="track-action track-action-quiet"
                    onClick={() => handleQueue(track)}
                    title="Add to queue"
                    aria-label={`Add ${track.title} to queue`}
                  >
                    <PlusIcon size={18} />
                  </button>
                  <FavoriteButton track={track} />
                </span>
              </li>
            ))}
          </ol>

          <p className="role-note">
            Only recordings that are still available appear here. Playback
            continues while you browse.
          </p>
        </section>
      )}
    </section>
  );
}
