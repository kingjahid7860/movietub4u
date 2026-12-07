import { describe, expect, it } from "vitest";
import { hasDiscoverySession } from "@/lib/discover.functions";

describe("movie discovery session rule", () => {
  it("rejects requests without a session token", () => {
    expect(hasDiscoverySession(null)).toBe(false);
  });

  it("allows suggestions when a session token exists", () => {
    expect(hasDiscoverySession("signed-in-session")).toBe(true);
  });

  it("rejects anonymous guest sessions even when they have a token", () => {
    expect(hasDiscoverySession("guest-session", true)).toBe(false);
  });
});