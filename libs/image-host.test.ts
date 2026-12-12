import { describe, expect, it } from "vitest";
import { isOwnedImage, ownedImageOrNull } from "./image-host";

describe("isOwnedImage", () => {
  it("accepts what we host", () => {
    expect(isOwnedImage("https://res.cloudinary.com/dvvjxorpm/image/upload/v1/a.jpg")).toBe(true);
    expect(isOwnedImage("https://odos.market/banner.png")).toBe(true);
  });

  it("accepts a bundled asset path", () => {
    expect(isOwnedImage("/banners/sale.png")).toBe(true);
  });

  it("refuses the URL that was actually live on the homepage", () => {
    expect(isOwnedImage("https://imgs.search.brave.com/5MSS/rs:fit:860:0:0:0/g:ce/aHR0")).toBe(false);
  });

  it("refuses the stock photo behind the proxy", () => {
    expect(isOwnedImage("https://img.magnific.com/premium-photo/new-arrivals.jpg")).toBe(false);
  });

  it("refuses a lookalike host", () => {
    // A substring check would have accepted this.
    expect(isOwnedImage("https://res.cloudinary.com.evil.test/a.jpg")).toBe(false);
  });

  it("treats a protocol-relative foreign URL as foreign, not as a path", () => {
    expect(isOwnedImage("//img.magnific.com/premium-photo/x.jpg")).toBe(false);
  });

  it("refuses nothing-at-all rather than throwing", () => {
    for (const bad of [null, undefined, "", "   ", "not a url"]) {
      expect(isOwnedImage(bad)).toBe(false);
    }
  });

  it("hands back null so a fallback can take over", () => {
    expect(ownedImageOrNull("https://imgs.search.brave.com/x")).toBeNull();
    expect(ownedImageOrNull("https://res.cloudinary.com/x/a.jpg")).toBe("https://res.cloudinary.com/x/a.jpg");
  });
});
