import { describe, expect, it } from "vitest";
import { getPrivateMediaPath, isAllowedPrivateMediaPath, movieReferencesPrivateMedia, persistedMediaReference, privateMediaReference, proxyPublicMovieMedia } from "@/lib/media-links";
import { MOVIES } from "@/lib/movies";

describe("public title media access", () => {
  const imageUrl = "https://example.test/storage/v1/object/sign/media/posters/cover.jpg?token=short-lived";

  it("extracts a private-media object path without its signed token", () => {
    expect(getPrivateMediaPath(imageUrl)).toBe("posters/cover.jpg");
  });

  it("recognizes the checked public image address after saving it", () => {
    const savedUrl = "/api/public/media?slug=sample-title&path=posters%2Fcover.jpg";
    expect(getPrivateMediaPath(savedUrl)).toBe("posters/cover.jpg");
    expect(movieReferencesPrivateMedia({ poster: savedUrl }, "posters/cover.jpg")).toBe(true);
  });

  it("stores media paths without a reusable signed URL", () => {
    const stored = privateMediaReference("posters/cover.jpg");
    expect(stored).toBe("m4u-media:posters%2Fcover.jpg");
    expect(getPrivateMediaPath(stored)).toBe("posters/cover.jpg");
    expect(persistedMediaReference(imageUrl)).toBe(stored);
    expect(movieReferencesPrivateMedia({ poster: stored }, "posters/cover.jpg")).toBe(true);
    expect(getPrivateMediaPath("m4u-media:posters%2F..%2Fprivate.jpg")).toBeNull();
  });

  it("replaces signed links in public catalog data without returning their tokens", () => {
    const sample = MOVIES[0];
    if (!sample) throw new Error("Missing test movie");
    const result = proxyPublicMovieMedia({ ...sample, poster: imageUrl }, "sample-title");
    if (!result.poster) throw new Error("Missing proxied poster");
    const parsed = new URL(result.poster, "https://movietub4u.invalid");
    expect(parsed.pathname).toBe("/api/public/media");
    expect(parsed.searchParams.get("slug")).toBe("sample-title");
    expect(parsed.searchParams.get("path")).toBe("posters/cover.jpg");
    expect(result.poster).not.toContain("token=short-lived");
  });

  it("allows only a path referenced by that title", () => {
    expect(movieReferencesPrivateMedia({ poster: imageUrl }, "posters/cover.jpg")).toBe(true);
    expect(movieReferencesPrivateMedia({ poster: imageUrl }, "posters/another.jpg")).toBe(false);
  });

  it("rejects paths outside the upload folders or with traversal segments", () => {
    expect(isAllowedPrivateMediaPath("posters/cover.jpg")).toBe(true);
    expect(isAllowedPrivateMediaPath("private/cover.jpg")).toBe(false);
    expect(isAllowedPrivateMediaPath("posters/../private.jpg")).toBe(false);
  });
});