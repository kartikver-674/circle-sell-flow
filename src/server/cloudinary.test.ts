import { afterEach, describe, expect, it, vi } from "vitest";
import { isOurPhoto, signParams } from "./cloudinary";

describe("signParams", () => {
  it("matches the worked example in Cloudinary's signature docs", () => {
    const params = { eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 };
    expect(signParams(params, "abcd")).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("does not depend on the order the parameters are given in", () => {
    expect(signParams({ b: 2, a: 1 }, "s")).toBe(signParams({ a: 1, b: 2 }, "s"));
  });
});

describe("isOurPhoto", () => {
  afterEach(() => vi.unstubAllEnvs());
  const url = (cloud: string, id: string) => `https://res.cloudinary.com/${cloud}/image/upload/v1734512345/${id}.jpg`;

  it("accepts photos on our account, in our folders", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "ours");
    expect(isOurPhoto({ url: url("ours", "listings/abc123"), publicId: "listings/abc123" })).toBe(true);
    expect(isOurPhoto({ url: url("ours", "seed/iphone-13-front"), publicId: "seed/iphone-13-front" })).toBe(true);
  });

  it("refuses another site, another account, another folder, or a URL that is not the photo", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "ours");
    expect(isOurPhoto({ url: "https://example.com/listings/abc123.jpg", publicId: "listings/abc123" })).toBe(false);
    expect(isOurPhoto({ url: url("theirs", "listings/abc123"), publicId: "listings/abc123" })).toBe(false);
    expect(isOurPhoto({ url: url("ours", "avatars/abc123"), publicId: "avatars/abc123" })).toBe(false);
    expect(isOurPhoto({ url: url("ours", "listings/other"), publicId: "listings/abc123" })).toBe(false);
    expect(isOurPhoto({ url: url("ours", "listings/a b"), publicId: "listings/a b" })).toBe(false);
  });

  it("refuses everything when uploads are not set up", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "");
    expect(isOurPhoto({ url: url("ours", "listings/abc123"), publicId: "listings/abc123" })).toBe(false);
  });
});
