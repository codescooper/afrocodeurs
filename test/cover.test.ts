import { afterEach, describe, expect, it, vi } from "vitest";

import { isUploadedImageUrl } from "@/lib/cover";

const file = "uploads/2026/12/0f8fad5b-d9cb-469f-a165-70867728950e.webp";

afterEach(() => vi.unstubAllEnvs());

describe("cover image urls", () => {
  it("accepts images uploaded on the site", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://afrocodeurs.org/");
    expect(isUploadedImageUrl(`https://afrocodeurs.org/${file}`)).toBe(true);
  });

  it("accepts images uploaded to the configured object storage", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://afrocodeurs.org");
    vi.stubEnv("S3_PUBLIC_URL", "https://cdn.example.com/media");
    expect(isUploadedImageUrl(`https://cdn.example.com/media/${file}`)).toBe(true);
    expect(isUploadedImageUrl(`https://cdn.example.com/${file}`)).toBe(false);
  });

  it("rejects foreign hosts, other paths, tricks and non-images", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://afrocodeurs.org");
    expect(isUploadedImageUrl(`https://evil.example/${file}`)).toBe(false);
    expect(isUploadedImageUrl(`https://afrocodeurs.org.evil.example/${file}`)).toBe(false);
    expect(isUploadedImageUrl("https://afrocodeurs.org/uploads/../api/health")).toBe(false);
    expect(isUploadedImageUrl(`https://afrocodeurs.org/${file}?x=1`)).toBe(false);
    expect(isUploadedImageUrl(`https://user@afrocodeurs.org/${file}`)).toBe(false);
    expect(isUploadedImageUrl("https://afrocodeurs.org/uploads/2026/12/0f8fad5b-d9cb-469f-a165-70867728950e.svg")).toBe(false);
    expect(isUploadedImageUrl(`javascript:alert(1)//${file}`)).toBe(false);
    expect(isUploadedImageUrl("pas une url")).toBe(false);
  });
});
