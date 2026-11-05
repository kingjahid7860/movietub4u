import { describe, expect, it } from "vitest";
import { youtubeVideoId } from "@/lib/youtube";

describe("YouTube trailer URLs without an API key", () => {
  it("supports direct YouTube watch links", () => {
    expect(youtubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=15")).toBe("dQw4w9WgXcQ");
  });
  it("supports shared short links", () => {
    expect(youtubeVideoId("https://youtu.be/dQw4w9WgXcQ?si=share")).toBe("dQw4w9WgXcQ");
  });
  it("supports shorts, live and embedded video links", () => {
    for (const path of ["shorts", "live", "embed"]) {
      expect(youtubeVideoId(`https://www.youtube.com/${path}/dQw4w9WgXcQ`)).toBe("dQw4w9WgXcQ");
    }
  });
  it("rejects unrelated domains, unsafe URLs and non-video links", () => {
    for (const url of [undefined, "", "javascript:alert(1)", "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/results?search_query=trailer", "https://youtu.be/invalid"]) {
      expect(youtubeVideoId(url)).toBeNull();
    }
  });
});