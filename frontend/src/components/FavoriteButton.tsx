import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, getTrack, setTrackFavorite } from "../api";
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
  const favoriteQuery = useQuery({
    queryKey: ["track-favorite", track.id],
    queryFn: async () => (await getTrack(track.id)).is_favorite,
    initialData: track.is_favorite,
  });
  const isFavorite = favoriteQuery.data;

  const mutation = useMutation({
    mutationFn: (next: boolean) => setTrackFavorite(track.id, next),
    onMutate: async (next) => {
      await queryClient.cancelQueries({
        queryKey: ["track-favorite", track.id],
      });
      const previous = queryClient.getQueryData<boolean>([
        "track-favorite",
        track.id,
      ]);
      queryClient.setQueryData(["track-favorite", track.id], next);
      return { previous };
    },
    onSuccess: (state) => {
      queryClient.setQueryData(
        ["track-favorite", track.id],
        state.is_favorite,
      );
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["tracks"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
      queryClient.invalidateQueries({ queryKey: ["playlist"] });
    },
    onError: (mutationError, _next, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(
          ["track-favorite", track.id],
          context.previous,
        );
      }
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
