import { Link } from "react-router-dom";

import { FavoriteButton } from "./FavoriteButton";
import { PlayIcon } from "./playerIcons";
import { usePlayer } from "../player";
import { artStyle, formatTime, trackInitials } from "../playerVisuals";
import type { Track } from "../types";

export function CatalogTrackList({
  tracks,
  page,
  pageSize,
}: {
  tracks: Track[];
  page: number;
  pageSize: number;
}) {
  const { playTrack, currentTrack } = usePlayer();

  return (
    <ol className="track-list catalog-track-list">
      {tracks.map((track, index) => (
        <li
          className={[
            currentTrack?.id === track.id ? "is-current-track" : "",
            !track.is_available ? "is-unavailable-track" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          key={track.id}
          style={artStyle(track)}
        >
          <div className="track-play-surface">
            <span className="track-number mono">
              {String(track.track_number ?? (page - 1) * pageSize + index + 1).padStart(2, "0")}
            </span>
            <span className="track-artwork" aria-hidden="true">
              <span>{trackInitials(track)}</span>
            </span>
            <span className="track-main">
              <strong>{track.title}</strong>
              <span>
                {track.artist_id ? (
                  <Link to={`/artists/${track.artist_id}`}>
                    {track.artist_name}
                  </Link>
                ) : (
                  track.artist_name
                )}
                {track.album_title && track.album_id ? (
                  <>
                    {" · "}
                    <Link to={`/albums/${track.album_id}`}>
                      {track.album_title}
                    </Link>
                  </>
                ) : track.album_title ? (
                  ` · ${track.album_title}`
                ) : null}
              </span>
              {track.tags && track.tags.length > 0 && (
                <span className="catalog-track-tags">
                  {track.tags.join(" · ")}
                </span>
              )}
            </span>
            <span className="track-duration mono">
              {formatTime(track.duration_seconds)}
            </span>
          </div>
          <span className="track-actions">
            {track.is_available ? (
              <button
                type="button"
                className="track-action track-action-play"
                onClick={() => playTrack(track)}
                aria-label={`Play ${track.title}`}
                title="Play now"
              >
                <PlayIcon size={16} />
              </button>
            ) : (
              <span className="catalog-unavailable mono">Unavailable</span>
            )}
            {track.is_available && <FavoriteButton track={track} />}
          </span>
        </li>
      ))}
    </ol>
  );
}
