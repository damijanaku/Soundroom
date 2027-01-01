import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HistoryPage } from "./pages/HistoryPage";
import { PlayerProvider, usePlayer } from "./player";
import { FavoriteButton } from "./components/FavoriteButton";
import type { ListeningHistoryEntry, ListeningHistoryPage, Track } from "./types";

const apiMocks = vi.hoisted(() => ({
  listFavorites: vi.fn(),
  listListeningHistory: vi.fn(),
}));

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    listFavorites: apiMocks.listFavorites,
    listListeningHistory: apiMocks.listListeningHistory,
  };
});

const favoriteTrack: Track = {
  id: "track-favorite",
  title: "Favorite Song",
  artist_name: "Test Artist",
  album_title: "Test Album",
  release_year: null,
  duration_seconds: 180,
  mime_type: "audio/mpeg",
  source_type: "upload",
  is_available: true,
  is_favorite: true,
  created_at: "2026-11-08T12:30:00Z",
};

function CurrentTrackFavorite() {
  const { currentTrack } = usePlayer();
  return currentTrack ? <FavoriteButton track={currentTrack} /> : null;
}

function entry(
  id: string,
  title: string,
  overrides: Partial<ListeningHistoryEntry> = {},
): ListeningHistoryEntry {
  return {
    id,
    track_id: `track-${id}`,
    title,
    artist_name: "Test Artist",
    album_title: "Test Album",
    duration_seconds: 180,
    played_at: "2026-11-08T12:30:00Z",
    is_available: true,
    ...overrides,
  };
}

function page(
  items: ListeningHistoryEntry[],
  overrides: Partial<ListeningHistoryPage> = {},
): ListeningHistoryPage {
  return {
    items,
    page: 1,
    page_size: 20,
    total: items.length,
    total_pages: 1,
    ...overrides,
  };
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function renderHistory(
  children: ReactNode = <HistoryPage />,
  initialEntry = "/history",
) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <PlayerProvider>
        <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
      </PlayerProvider>
    </QueryClientProvider>,
  );
}

describe("HistoryPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.listFavorites.mockResolvedValue([]);
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  it("lists listening events newest first", async () => {
    apiMocks.listListeningHistory.mockResolvedValue(
      page([entry("2", "Newest Song"), entry("1", "Older Song")]),
    );

    renderHistory();

    expect(await screen.findByText("Newest Song")).toBeInTheDocument();
    expect(screen.getByText("Older Song")).toBeInTheDocument();
    expect(screen.getByText("2 listens")).toBeInTheDocument();
    expect(apiMocks.listListeningHistory).toHaveBeenCalledWith(1);
  });

  it("shows each listen time and marks only one matching active playback", async () => {
    apiMocks.listListeningHistory.mockResolvedValue(
      page([
        entry("newest", "Repeated Song", { track_id: "repeated-track" }),
        entry("older", "Repeated Song", { track_id: "repeated-track" }),
      ]),
    );

    renderHistory();

    expect(await screen.findAllByText("Nov 8, 2026, 12:30 PM")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Play Repeated Song" })[0]);

    await waitFor(() => {
      expect(screen.getAllByText("Playing")).toHaveLength(1);
    });
  });

  it("clamps an out-of-range page to the last history page", async () => {
    apiMocks.listListeningHistory.mockImplementation((pageNumber: number) =>
      Promise.resolve(
        page([entry("last", "Last Page Song")], {
          page: pageNumber,
          total: 21,
          total_pages: 2,
        }),
      ),
    );

    renderHistory(<HistoryPage />, "/history?page=9");

    expect(await screen.findByText("Last Page Song")).toBeInTheDocument();
    await waitFor(() => {
      expect(apiMocks.listListeningHistory).toHaveBeenLastCalledWith(2);
    });
  });

  it("shows the empty state when no listens were recorded", async () => {
    apiMocks.listListeningHistory.mockResolvedValue(page([]));

    renderHistory();

    expect(
      await screen.findByText("No listens recorded yet."),
    ).toBeInTheDocument();
  });

  it("marks deleted or unavailable tracks as unavailable", async () => {
    apiMocks.listListeningHistory.mockResolvedValue(
      page([
        entry("2", "Missing Song", {
          track_id: null,
          is_available: false,
        }),
        entry("1", "Disabled Song", { is_available: false }),
      ]),
    );

    renderHistory();

    expect(await screen.findByText("Missing Song")).toBeInTheDocument();
    expect(screen.getAllByText(/^Unavailable ·/)).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Play Missing Song" }),
    ).not.toBeInTheDocument();
  });

  it("plays a history entry with its current favorite state", async () => {
    apiMocks.listFavorites.mockResolvedValue([favoriteTrack]);
    apiMocks.listListeningHistory.mockResolvedValue(
      page([
        entry("favorite", "Favorite Song", {
          track_id: favoriteTrack.id,
        }),
      ]),
    );

    renderHistory(
      <>
        <HistoryPage />
        <CurrentTrackFavorite />
      </>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Play Favorite Song" }),
    );

    expect(
      await screen.findByRole("button", {
        name: "Remove Favorite Song from favorites",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("moves between history pages", async () => {
    apiMocks.listListeningHistory.mockImplementation((pageNumber: number) =>
      Promise.resolve(
        pageNumber === 1
          ? page([entry("1", "First Page Song")], {
              page: 1,
              total: 21,
              total_pages: 2,
            })
          : page([entry("2", "Second Page Song")], {
              page: 2,
              total: 21,
              total_pages: 2,
            }),
      ),
    );

    renderHistory();

    expect(await screen.findByText("First Page Song")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(apiMocks.listListeningHistory).toHaveBeenLastCalledWith(2);
    });
    expect(await screen.findByText("Second Page Song")).toBeInTheDocument();
  });

  it("shows an error message when history cannot be loaded", async () => {
    apiMocks.listListeningHistory.mockRejectedValue(new Error("offline"));

    renderHistory();

    expect(
      await screen.findByText("Your listening history could not be loaded."),
    ).toBeInTheDocument();
  });
});
