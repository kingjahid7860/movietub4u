import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchAdminTitles } from "@/lib/admin-title-search";
import { tmdbSearch, tmdbSeasons, tmdbTvForImdb } from "@/lib/tmdb";
import { imdbSearch } from "@/lib/imdb";
vi.mock("@/lib/tmdb", () => ({ tmdbSearch: vi.fn(), tmdbSeasons: vi.fn(), tmdbTvForImdb: vi.fn() }));
vi.mock("@/lib/imdb", () => ({ imdbSearch: vi.fn() }));

describe("parallel provider season search", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(tmdbSearch).mockResolvedValue([]);
    vi.mocked(imdbSearch).mockResolvedValue([]);
  });
  it("expands all ten seasons even for the fifth TV show", async () => {
    vi.mocked(tmdbSearch).mockResolvedValue(Array.from({ length: 5 }, (_, i) => ({ id: 9000 + i, media: "tv", title: `Show ${i}`, year: "2024", overview: "" })));
    vi.mocked(tmdbSeasons).mockImplementation(async (id) => Array.from({ length: 10 }, (_, i) => ({ s: i + 1, name: "", count: 12, poster: `https://images.test/${id}/${i + 1}.jpg` })));
    const result = vi.fn();
    await searchAdminTitles("Show s2", { tmdb: "test", imdb: "test" }, [], new AbortController().signal, result, vi.fn(), async () => []);
    const last = result.mock.calls.at(-1)?.[0];
    expect(last).toHaveLength(50);
    expect(last[0].season).toBe(2);
    expect(last.find((h: { title: string }) => h.title === "Show 4 S10").poster).toBe("https://images.test/9004/10.jpg");
    expect(imdbSearch).toHaveBeenCalledWith("Show", "test", expect.any(AbortSignal));
  });
  it("resolves IMDb-only series by its exact ID into season cards", async () => {
    vi.mocked(imdbSearch).mockResolvedValue([{ id: "tt123", media: "tv", title: "Solo Leveling", year: "2024", overview: "", data: {} }]);
    vi.mocked(tmdbTvForImdb).mockResolvedValue(98001);
    vi.mocked(tmdbSeasons).mockResolvedValue([{ s: 1, name: "", count: 12 }, { s: 2, name: "", count: 13 }]);
    const result = vi.fn();
    await searchAdminTitles("Solo Leveling S02", { tmdb: "test", imdb: "test" }, [], new AbortController().signal, result, vi.fn(), async () => []);
    expect(tmdbTvForImdb).toHaveBeenCalledWith("tt123", "test", expect.any(AbortSignal));
    expect(result.mock.calls.at(-1)?.[0].map((h: { season: number }) => h.season)).toEqual([2, 1]);
  });
  it("does not invent IMDb seasons when no metadata provider is available", async () => {
    vi.mocked(imdbSearch).mockResolvedValue([{ id: "tt456", media: "tv", title: "Unmapped", year: "2024", overview: "", data: {} }]);
    const result = vi.fn();
    await searchAdminTitles("Unmapped", { tmdb: null, imdb: "test" }, [], new AbortController().signal, result, vi.fn(), async () => []);
    expect(result.mock.calls.at(-1)?.[0][0]).toMatchObject({ seasonUnavailable: true });
    expect(result.mock.calls.at(-1)?.[0][0].season).toBeUndefined();
  });
  it("never renders a cancelled query's results", async () => {
    const controller = new AbortController(); controller.abort();
    const result = vi.fn();
    await searchAdminTitles("Solo", { tmdb: "test", imdb: "test" }, [], controller.signal, result, vi.fn(), async () => []);
    expect(result).not.toHaveBeenCalled();
  });
});