import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { ApiError, setTrackFavorite } from "../api";
import type { Track } from "../types";
import { HeartIcon } from "./playerIcons";

interface FavoriteButtonProps {
  track: Track;
  size?: number;
  className?: string;
}

export function FavoriteButton({
  track,
  size = 17,
  className = "",
}: FavoriteButtonProps) {
  const queryClient = useQueryClient();
  const [isFavorite, setIsFavorite] = useState(track.is_favorite);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsFavorite(track.is_favorite);
  }, [track.id, track.is_favorite]);

  const mutation = useMutation({
    mutationFn: (next: boolean) => setTrackFavorite(track.id, next),
    onSuccess: (state) => {
      setIsFavorite(state.is_favorite);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      queryClient.invalidateQueries({ queryKey: ["playlist"] });
    },
    onError: (mutationError) => {
      setError(
        mutationError instanceof ApiError
          ? mutationError.message
          : "The favorite could not be saved.",
      );
    },
  });

  const label = isFavorite
    ? `Remove ${track.title} from favorites`
    : `Add ${track.title} to favorites`;

  return (
    <span className={`favorite-toggle ${className}`.trim()}>
      <button
        type="button"
        className={`track-action favorite-button ${
          isFavorite ? "is-favorite" : ""
        }`.trim()}
        onClick={() => mutation.mutate(!isFavorite)}
        disabled={mutation.isPending}
        aria-pressed={isFavorite}
        aria-label={label}
        title={isFavorite ? "Remove from favorites" : "Add to favorites"}
      >
        <HeartIcon size={size} filled={isFavorite} />
      </button>
      {error && (
        <span className="favorite-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
