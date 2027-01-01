import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AlbumPage } from "./pages/AlbumPage";
import { ArtistPage } from "./pages/ArtistPage";
import { LibraryPage } from "./pages/LibraryPage";
import { PlayerProvider } from "./player";
import type {
  AlbumDetail,
  ArtistDetail,
  CatalogFilterOptions,
  Track,
  TrackPage,
} from "./types";

const apiMocks = vi.hoisted(() => ({
  getAlbum: vi.fn(),
  getArtist: vi.fn(),
  getCatalogFilters: vi.fn(),
  listTracks: vi.fn(),
}));

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    getAlbum: apiMocks.getAlbum,
    getArtist: apiMocks.getArtist,
    getCatalogFilters: apiMocks.getCatalogFilters,
    listTracks: apiMocks.listTracks,
  };
});

const track: Track = {
  id: "track-1",
  artist_id: "artist-1",
  album_id: "album-1",
  title: "Blue Note",
  artist_name: "The Example",
  album_title: "First Record",
  release_year: 2020,
  track_number: 7,
  disc_number: 1,
  duration_seconds: 180,
  mime_type: "audio/mpeg",
  source_type: "upload",
  is_available: true,
  is_favorite: false,
  tags: ["Jazz", "Soul"],
  created_at: "2026-12-01T00:00:00Z",
};

const filterOptions: CatalogFilterOptions = {
  artists: [{ id: "artist-1", name: "The Example" }],
  albums: [
    {
      id: "album-1",
      title: "First Record",
      release_year: 2020,
      track_count: 1,
      artist_id: "artist-1",
      artist_name: "The Example",
    },
  ],
  years: [2020],
  tags: [
    { id: "tag-jazz", name: "Jazz" },
    { id: "tag-soul", name: "Soul" },
  ],
};

function trackPage(items: Track[] = [track]): TrackPage {
  return {
    items,
    page: 1,
    page_size: 20,
    total: items.length,
    total_pages: items.length ? 1 : 0,
  };
}

function artistDetail(): ArtistDetail {
  return {
    id: "artist-1",
    name: "The Example",
    albums: [
      {
        id: "album-1",
        title: "First Record",
        release_year: 2020,
        track_count: 1,
      },
    ],
    tracks: trackPage(),
  };
}

function albumDetail(): AlbumDetail {
  return {
    id: "album-1",
    title: "First Record",
    release_year: 2020,
    artist: { id: "artist-1", name: "The Example" },
    tracks: trackPage(),
  };
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-search">{location.search}</output>;
}

function renderCatalog(
  element: ReactNode,
  path = "/library",
  route = "/library",
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queryClient.setQueryData(["auth"], {
    user: {
      id: "user-1",
      email: "listener@example.com",
      display_name: "Listener",
      role: "listener",
      is_active: true,
      created_at: "2026-01-01T00:00:00Z",
    },
    csrf_token: "csrf",
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PlayerProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={element} />
          </Routes>
          <LocationProbe />
        </MemoryRouter>
      </PlayerProvider>
    </QueryClientProvider>,
  );
}

describe("catalog browsing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.getCatalogFilters.mockResolvedValue(filterOptions);
    apiMocks.listTracks.mockResolvedValue(trackPage());
    apiMocks.getArtist.mockResolvedValue(artistDetail());
    apiMocks.getAlbum.mockResolvedValue(albumDetail());
  });

  it("combines selected filters and stores them in the URL", async () => {
    renderCatalog(<LibraryPage />);

    await screen.findByRole("option", { name: "The Example" });
    const artistFilter = await screen.findByRole("combobox", {
      name: "Filter by artist",
    });
    fireEvent.change(artistFilter, { target: { value: "artist-1" } });
    expect(artistFilter).toHaveValue("artist-1");
    await waitFor(() => {
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "artist_id=artist-1",
      );
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by album" }), {
      target: { value: "album-1" },
    });
    await waitFor(() => {
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "album_id=album-1",
      );
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by year" }), {
      target: { value: "2020" },
    });
    await waitFor(() => {
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "year=2020",
      );
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Jazz" }));
    await waitFor(() => {
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "tag_ids=tag-jazz",
      );
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Soul" }));

    await waitFor(() => {
      expect(apiMocks.listTracks).toHaveBeenLastCalledWith({
        q: undefined,
        page: 1,
        artistId: "artist-1",
        albumId: "album-1",
        year: 2020,
        tagIds: ["tag-jazz", "tag-soul"],
      });
    });
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "artist_id=artist-1",
    );
    expect(screen.getByRole("link", { name: "The Example" })).toHaveAttribute(
      "href",
      "/artists/artist-1",
    );
    expect(screen.getByRole("link", { name: "First Record" })).toHaveAttribute(
      "href",
      "/albums/album-1",
    );
  });

  it("shows a clearable empty state when filters have no matches", async () => {
    apiMocks.listTracks.mockResolvedValue(trackPage([]));

    renderCatalog(<LibraryPage />, "/library?year=1900");

    expect(
      await screen.findByText("No recordings match these filters."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    await waitFor(() => {
      expect(screen.getByTestId("location-search")).toHaveTextContent("");
    });
  });

  it("shows an artist discography and links to its albums", async () => {
    renderCatalog(<ArtistPage />, "/artists/artist-1", "/artists/:artistId");

    expect(await screen.findByRole("heading", { name: "The Example" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /First Record/ })[0]).toHaveAttribute(
      "href",
      "/albums/album-1",
    );
    expect(screen.getByText("Blue Note")).toBeInTheDocument();
    expect(apiMocks.getArtist).toHaveBeenCalledWith("artist-1", 1);
  });

  it("shows album tracks and links back to the artist", async () => {
    renderCatalog(<AlbumPage />, "/albums/album-1", "/albums/:albumId");

    expect(await screen.findByRole("heading", { name: "First Record" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "The Example" })[0]).toHaveAttribute(
      "href",
      "/artists/artist-1",
    );
    expect(screen.getByText("Blue Note")).toBeInTheDocument();
    expect(screen.getByText("07")).toBeInTheDocument();
    expect(apiMocks.getAlbum).toHaveBeenCalledWith("album-1", 1);
  });

  it("shows unavailable tracks without offering playback", async () => {
    const unavailable = {
      ...track,
      id: "track-disabled",
      title: "Unavailable Song",
      is_available: false,
    };
    apiMocks.getAlbum.mockResolvedValue({
      ...albumDetail(),
      tracks: trackPage([unavailable]),
    });

    renderCatalog(<AlbumPage />, "/albums/album-1", "/albums/:albumId");

    expect(await screen.findByText("Unavailable Song")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Play Unavailable Song" }),
    ).not.toBeInTheDocument();
  });
});
