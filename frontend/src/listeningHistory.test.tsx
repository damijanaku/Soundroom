import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlayerProvider, usePlayer } from "./player";
import type { Track } from "./types";

const apiMocks = vi.hoisted(() => ({
  recordListening: vi.fn(),
}));

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    recordListening: apiMocks.recordListening,
  };
});

const track: Track = {
  id: "first-track",
  title: "First Song",
  artist_name: "Test Artist",
  album_title: null,
  release_year: null,
  duration_seconds: 180,
  mime_type: "audio/mpeg",
  source_type: "upload",
  is_available: true,
  is_favorite: false,
  created_at: "2026-11-08T00:00:00Z",
};

const secondTrack: Track = {
  ...track,
  id: "second-track",
  title: "Second Song",
};

function PlayerHarness() {
  const { playTrack, next, toggle, state, currentTrack } = usePlayer();
  return (
    <>
      <button type="button" onClick={() => playTrack(track, [track, secondTrack])}>
        Play track
      </button>
      <button type="button" onClick={next}>
        Next track
      </button>
      <button type="button" onClick={toggle}>
        Toggle playback
      </button>
      <span data-testid="current-track">{currentTrack?.title ?? "none"}</span>
      <span data-testid="is-playing">{String(state.isPlaying)}</span>
    </>
  );
}

function renderPlayer() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PlayerProvider>
        <PlayerHarness />
      </PlayerProvider>
    </QueryClientProvider>,
  );
}

function audioElement(): HTMLAudioElement {
  const audio = document.querySelector("audio");
  if (!audio) {
    throw new Error("Audio element not found");
  }
  return audio;
}

function playAt(seconds: number, duration = 180) {
  const audio = audioElement();
  Object.defineProperty(audio, "duration", {
    configurable: true,
    value: duration,
  });
  Object.defineProperty(audio, "currentTime", {
    configurable: true,
    writable: true,
    value: seconds,
  });
  fireEvent.timeUpdate(audio);
}

describe("listening history threshold", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.recordListening.mockResolvedValue({
      id: "entry",
      track_id: track.id,
      title: track.title,
      artist_name: track.artist_name,
      album_title: null,
      duration_seconds: 180,
      played_at: "2026-11-08T00:00:00Z",
      is_available: true,
    });
  });

  it("records one event when playback first reaches half the track", async () => {
    renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Play track" }));

    playAt(45);
    expect(apiMocks.recordListening).not.toHaveBeenCalled();

    playAt(90);
    await waitFor(() => {
      expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);
    });

    playAt(150);
    expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);

    const [trackId, idempotencyKey] = apiMocks.recordListening.mock.calls[0];
    expect(trackId).toBe(track.id);
    expect(idempotencyKey).toContain(track.id);
  });

  it("does not duplicate the event when playback is paused and resumed", async () => {
    renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Play track" }));

    playAt(90);
    await waitFor(() => {
      expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Toggle playback" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle playback" }));

    playAt(120);
    expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);
  });

  it("does not record a track skipped before the threshold", async () => {
    renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Play track" }));

    playAt(30);
    fireEvent.click(screen.getByRole("button", { name: "Next track" }));

    await waitFor(() => {
      expect(screen.getByTestId("current-track")).toHaveTextContent(
        "Second Song",
      );
    });
    expect(apiMocks.recordListening).not.toHaveBeenCalled();

    playAt(90);
    await waitFor(() => {
      expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);
    });
    expect(apiMocks.recordListening.mock.calls[0][0]).toBe(secondTrack.id);
  });

  it("records separate events for separate playbacks of the same track", async () => {
    renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Play track" }));
    playAt(90);

    await waitFor(() => {
      expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Play track" }));
    playAt(90);

    await waitFor(() => {
      expect(apiMocks.recordListening).toHaveBeenCalledTimes(2);
    });

    const firstKey = apiMocks.recordListening.mock.calls[0][1];
    const secondKey = apiMocks.recordListening.mock.calls[1][1];
    expect(secondKey).not.toBe(firstKey);
  });

  it("keeps playing when the history request fails", async () => {
    apiMocks.recordListening.mockRejectedValue(new Error("offline"));

    renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Play track" }));
    playAt(90);

    await waitFor(() => {
      expect(apiMocks.recordListening).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId("is-playing")).toHaveTextContent("true");
  });
});
