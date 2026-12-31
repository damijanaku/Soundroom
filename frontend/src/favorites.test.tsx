import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FavoriteButton } from "./components/FavoriteButton";
import { FavoritesPage } from "./pages/FavoritesPage";
import { PlayerProvider } from "./player";
import type { Track } from "./types";

const apiMocks = vi.hoisted(() => ({
  listFavorites: vi.fn(),
  setTrackFavorite: vi.fn(),
}));

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    listFavorites: apiMocks.listFavorites,
    setTrackFavorite: apiMocks.setTrackFavorite,
  };
});

const track: Track = {
  id: "track-1",
  title: "First Song",
  artist_name: "Test Artist",
  album_title: "Test Album",
  release_year: 2026,
  duration_seconds: 180,
  mime_type: "audio/mpeg",
  source_type: "upload",
  is_available: true,
  is_favorite: false,
  created_at: "2026-11-08T00:00:00Z",
};

const secondTrack: Track = {
  ...track,
  id: "track-2",
  title: "Second Song",
  is_favorite: true,
};

function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function renderWithProviders(children: ReactNode) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <PlayerProvider>
        <MemoryRouter initialEntries={["/favorites"]}>{children}</MemoryRouter>
      </PlayerProvider>
    </QueryClientProvider>,
  );
}

describe("FavoriteButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.listFavorites.mockResolvedValue([]);
  });

  it("marks a track as favorite and updates the accessible state", async () => {
    apiMocks.listFavorites.mockResolvedValue([track]);
    apiMocks.setTrackFavorite.mockResolvedValue({
      track_id: track.id,
      is_favorite: true,
    });

    renderWithProviders(<FavoriteButton track={track} />);

    const button = screen.getByRole("button", {
      name: "Add First Song to favorites",
    });
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);

    await waitFor(() => {
      expect(apiMocks.setTrackFavorite).toHaveBeenCalledWith(track.id, true);
    });
    expect(
      screen.getByRole("button", {
        name: "Remove First Song from favorites",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("removes a favorite when toggled again", async () => {
    apiMocks.listFavorites.mockResolvedValue([]);
    apiMocks.setTrackFavorite.mockResolvedValue({
      track_id: secondTrack.id,
      is_favorite: false,
    });

    renderWithProviders(<FavoriteButton track={secondTrack} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove Second Song from favorites",
      }),
    );

    await waitFor(() => {
      expect(apiMocks.setTrackFavorite).toHaveBeenCalledWith(
        secondTrack.id,
        false,
      );
    });
    expect(
      screen.getByRole("button", {
        name: "Add Second Song to favorites",
      }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("uses the shared favorites cache instead of a stale player track", async () => {
    apiMocks.listFavorites
      .mockResolvedValueOnce([secondTrack])
      .mockResolvedValue([]);

    const stalePlayerTrack = { ...secondTrack, is_favorite: false };
    apiMocks.setTrackFavorite.mockResolvedValue({
      track_id: secondTrack.id,
      is_favorite: false,
    });

    renderWithProviders(
      <>
        <FavoriteButton track={secondTrack} />
        <FavoriteButton track={stalePlayerTrack} />
      </>,
    );

    await waitFor(() => {
      expect(
        screen.getAllByRole("button", {
          name: "Remove Second Song from favorites",
        }),
      ).toHaveLength(2);
    });
    const buttons = screen.getAllByRole("button", {
      name: "Remove Second Song from favorites",
    });
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(buttons[1]);

    await waitFor(() => {
      expect(apiMocks.setTrackFavorite).toHaveBeenCalledWith(
        secondTrack.id,
        false,
      );
    });
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", {
          name: "Add Second Song to favorites",
        }),
      ).toHaveLength(2);
    });
  });
});

describe("FavoritesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists the favorite tracks", async () => {
    apiMocks.listFavorites.mockResolvedValue([secondTrack, track]);

    renderWithProviders(<FavoritesPage />);

    expect(await screen.findByText("Second Song")).toBeInTheDocument();
    expect(screen.getByText("First Song")).toBeInTheDocument();
    expect(screen.getByText("2 favorites")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Play all" }),
    ).toBeInTheDocument();
  });

  it("shows the empty state when nothing is marked", async () => {
    apiMocks.listFavorites.mockResolvedValue([]);

    renderWithProviders(<FavoritesPage />);

    expect(await screen.findByText("Nothing marked yet.")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Play all" }),
    ).not.toBeInTheDocument();
  });

  it("shows an error message when favorites cannot be loaded", async () => {
    apiMocks.listFavorites.mockRejectedValue(new Error("offline"));

    renderWithProviders(<FavoritesPage />);

    expect(
      await screen.findByText("Your favorites could not be loaded."),
    ).toBeInTheDocument();
  });
});
