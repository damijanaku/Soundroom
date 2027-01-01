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
  const favoritesQuery = useQuery({
    queryKey: ["favorites"],
    queryFn: listFavorites,
  });
  const favoriteStateQuery = useQuery({
    queryKey: ["favorite-state", track.id],
    queryFn: () => track.is_favorite,
    enabled: false,
  });
  const [error, setError] = useState<string | null>(null);

  const isFavorite =
    favoriteStateQuery.data ??
    (favoritesQuery.data
      ? favoritesQuery.data.some((favorite) => favorite.id === track.id)
      : track.is_favorite);

  const mutation = useMutation({
    mutationFn: (next: boolean) => setTrackFavorite(track.id, next),
    onSuccess: async (state) => {
      await queryClient.cancelQueries({ queryKey: ["favorites"] });
      queryClient.setQueryData(
        ["favorite-state", track.id],
        state.is_favorite,
      );
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      queryClient.setQueryData<Track[]>(["favorites"], (favorites) => {
        if (!favorites) {
          return state.is_favorite ? [{ ...track, is_favorite: true }] : [];
        }
        return state.is_favorite
          ? favorites.some((favorite) => favorite.id === track.id)
            ? favorites
            : [...favorites, { ...track, is_favorite: true }]
          : favorites.filter((favorite) => favorite.id !== track.id);
      });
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
