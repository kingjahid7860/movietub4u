import { describe, expect, it } from "vitest";
import { oauthReturnPath } from "@/lib/oauth-return-path";

describe("OAuth login return", () => {
  it("preserves consent authorization and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#confirm")).toBe("/.lovable/oauth/consent?authorization_id=abc#confirm");
  });
  it("rejects external redirects", () => {
    for (const target of ["//evil.invalid", "/\\evil.invalid", "https://evil.invalid", "/\n/evil.invalid"]) expect(oauthReturnPath(target)).toBe("/");
  });
});