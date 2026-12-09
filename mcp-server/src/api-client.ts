export interface BackendConfig {
  apiUrl: string;
  email: string;
  password: string;
}

export interface TrackSearch {
  q?: string;
  artistId?: string;
  albumId?: string;
  year?: number;
  tagIds?: string[];
  page: number;
}

export interface SoundroomBackend {
  searchTracks(input: TrackSearch): Promise<unknown>;
  listFavorites(): Promise<unknown>;
  listListeningHistory(page: number): Promise<unknown>;
  setFavorite(trackId: string, favorite: boolean): Promise<unknown>;
}

type FetchFunction = typeof fetch;

interface ApiErrorBody {
  detail?: unknown;
}

export class SoundroomApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "SoundroomApiError";
  }
}

export class SoundroomApiClient implements SoundroomBackend {
  private readonly baseUrl: string;
  private cookie: string | null = null;
  private csrfToken: string | null = null;
  private loginInFlight: Promise<void> | null = null;

  constructor(
    private readonly config: BackendConfig,
    private readonly fetchImpl: FetchFunction = fetch,
  ) {
    const parsedUrl = new URL(config.apiUrl);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("SOUNDROOM_API_URL must use HTTP or HTTPS.");
    }
    if (parsedUrl.username || parsedUrl.password) {
      throw new Error("SOUNDROOM_API_URL must not contain credentials.");
    }
    this.baseUrl = parsedUrl.origin;
  }

  async searchTracks(input: TrackSearch): Promise<unknown> {
    const params = new URLSearchParams();
    if (input.q) params.set("q", input.q);
    if (input.artistId) params.set("artist_id", input.artistId);
    if (input.albumId) params.set("album_id", input.albumId);
    if (input.year !== undefined) params.set("year", String(input.year));
    if (input.page > 1) params.set("page", String(input.page));
    for (const tagId of input.tagIds ?? []) {
      params.append("tag_ids", tagId);
    }

    return this.request(`/api/tracks?${params.toString()}`);
  }

  async listFavorites(): Promise<unknown> {
    return this.request("/api/favorites");
  }

  async listListeningHistory(page: number): Promise<unknown> {
    return this.request(`/api/listening-history?page=${page}`);
  }

  async setFavorite(trackId: string, favorite: boolean): Promise<unknown> {
    return this.request(`/api/tracks/${trackId}/favorite`, {
      method: favorite ? "PUT" : "DELETE",
    });
  }

  private async request(
    path: string,
    init: RequestInit = {},
    retriedAfterAuthentication = false,
  ): Promise<unknown> {
    await this.ensureAuthenticated();
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Cookie", this.cookie ?? "");
    if (init.body) headers.set("Content-Type", "application/json");
    if (init.method && init.method !== "GET") {
      headers.set("X-CSRF-Token", this.csrfToken ?? "");
    }

    let response: Response;
    try {
      response = await this.fetchImpl(new URL(path, this.baseUrl), {
        ...init,
        headers,
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new SoundroomApiError("Could not reach the Soundroom API.");
    }

    if (response.status === 401 && !retriedAfterAuthentication) {
      this.cookie = null;
      this.csrfToken = null;
      return this.request(path, init, true);
    }

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = (body as ApiErrorBody | null)?.detail;
      const message =
        typeof detail === "string"
          ? detail
          : `Soundroom API returned HTTP ${response.status}.`;
      throw new SoundroomApiError(message, response.status);
    }
    return body;
  }

  private async ensureAuthenticated(): Promise<void> {
    if (this.cookie && this.csrfToken) return;
    if (this.loginInFlight) return this.loginInFlight;

    this.loginInFlight = this.login();
    try {
      await this.loginInFlight;
    } finally {
      this.loginInFlight = null;
    }
  }

  private async login(): Promise<void> {
    const response = await this.fetchImpl(new URL("/api/auth/login", this.baseUrl), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: this.config.email,
        password: this.config.password,
      }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => {
      throw new SoundroomApiError("Could not reach the Soundroom API login.");
    });

    const body = (await response.json().catch(() => null)) as
      | { csrf_token?: unknown }
      | null;
    if (!response.ok) {
      throw new SoundroomApiError(
        response.status === 401 || response.status === 403
          ? "Soundroom agent login was rejected. Check the agent account credentials."
          : `Soundroom API login returned HTTP ${response.status}.`,
        response.status,
      );
    }

    const setCookie = response.headers.get("set-cookie");
    const cookie = setCookie?.split(";")[0];
    if (typeof body?.csrf_token !== "string" || !cookie) {
      throw new SoundroomApiError(
        "Soundroom login did not return the expected session cookie and CSRF token.",
      );
    }
    this.cookie = cookie;
    this.csrfToken = body.csrf_token;
  }
}

export function backendFromEnvironment(): SoundroomApiClient {
  const apiUrl = process.env.SOUNDROOM_API_URL?.trim();
  const email = process.env.SOUNDROOM_AGENT_EMAIL?.trim();
  const password = process.env.SOUNDROOM_AGENT_PASSWORD;
  if (!apiUrl || !email || !password) {
    throw new Error(
      "Set SOUNDROOM_API_URL, SOUNDROOM_AGENT_EMAIL, and SOUNDROOM_AGENT_PASSWORD before calling Soundroom tools.",
    );
  }
  return new SoundroomApiClient({ apiUrl, email, password });
}
