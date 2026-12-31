import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError, listFavorites, setTrackFavorite } from "../api";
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
  const [error, setError] = useState<string | null>(null);
  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: listFavorites,
  });
  const isFavorite = favoritesQuery.data
    ? favoritesQuery.data.some((favorite) => favorite.id === track.id)
    : track.is_favorite;

  const mutation = useMutation({
    mutationFn: (next: boolean) => setTrackFavorite(track.id, next),
    onSuccess: (state) => {
      setError(null);
      queryClient.setQueryData<Track[]>(["favorites"], (favorites) => {
        const current = favorites ?? [];
        if (state.is_favorite) {
          return current.some((favorite) => favorite.id === state.track_id)
            ? current
            : [...current, { ...track, is_favorite: true }];
        }
        return current.filter((favorite) => favorite.id !== state.track_id);
      });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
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
