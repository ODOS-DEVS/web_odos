import { describe, expect, it } from "vitest";
import { isCanonicalProductPath, productHref, productIdFromParam, productSlug } from "./product-url";

const PRODUCT = { id: "vendor-product-c66f4a5ceff4", name: "6-Wheel Remote Control Toy Delivery Truck" };

describe("productIdFromParam", () => {
  it("pulls the id back out of a readable address", () => {
    const param = productHref(PRODUCT).replace("/products/", "");
    expect(productIdFromParam(param)).toBe(PRODUCT.id);
  });

  it("leaves a bare id alone, so old links keep working", () => {
    expect(productIdFromParam(PRODUCT.id)).toBe(PRODUCT.id);
  });

  it("survives a stale slug from before a rename", () => {
    expect(productIdFromParam(`what-it-used-to-be-called-${PRODUCT.id}`)).toBe(PRODUCT.id);
  });

  it("hands back an unrecognised param unchanged rather than inventing an id", () => {
    expect(productIdFromParam("totally-made-up")).toBe("totally-made-up");
  });

  it("decodes before matching", () => {
    expect(productIdFromParam(encodeURIComponent(PRODUCT.id))).toBe(PRODUCT.id);
  });
});

describe("the id handed to the client", () => {
  /**
   * The bug this file exists for. The page extracted the id for its own lookup
   * and then passed the *raw route param* to the client component and the
   * reviews prefetch. The server HTML rendered correctly, so every check that
   * read server HTML passed, while the page errored in the browser the moment
   * it hydrated and refetched with `6-wheel-...-vendor-product-c66f4a5ceff4`.
   *
   * An id that still carries its slug is the signature of that mistake.
   */
  it("is the bare id, never the slug-and-id the route carries", () => {
    const routeParam = productHref(PRODUCT).replace("/products/", "");
    const handedToClient = productIdFromParam(routeParam);

    expect(handedToClient).toBe(PRODUCT.id);
    expect(handedToClient).not.toContain(productSlug(PRODUCT.name));
    expect(handedToClient.startsWith("vendor-product-")).toBe(true);
  });

  it("is stable however many times it is extracted", () => {
    // The page extracts twice -- once in loadProduct, once for the client.
    const once = productIdFromParam(productHref(PRODUCT).replace("/products/", ""));
    expect(productIdFromParam(once)).toBe(once);
  });
});

describe("productHref", () => {
  it("builds the readable address", () => {
    expect(productHref(PRODUCT)).toBe(
      "/products/6-wheel-remote-control-toy-delivery-vendor-product-c66f4a5ceff4",
    );
  });

  it("reads the id back for products ODOS added itself", () => {
    const odos = { id: "admin-product-1d8dd282d2e0", name: "Kente tote" };
    expect(productHref(odos)).toBe("/products/kente-tote-admin-product-1d8dd282d2e0");
    expect(productIdFromParam("kente-tote-admin-product-1d8dd282d2e0")).toBe(odos.id);
  });

  it("leaves the name off when the id couldn't be found again", () => {
    expect(productHref({ id: "kente-tote", name: "Kente tote" })).toBe("/products/kente-tote");
  });

  it("closes up apostrophes rather than making them separators", () => {
    expect(productSlug("Men's Leather Sandals")).toBe("mens-leather-sandals");
  });

  it("falls back to the bare id when a name slugifies to nothing", () => {
    expect(productHref({ id: PRODUCT.id, name: "!!! ???" })).toBe(`/products/${PRODUCT.id}`);
  });

  it("recognises its own output as canonical", () => {
    const param = productHref(PRODUCT).replace("/products/", "");
    expect(isCanonicalProductPath(param, PRODUCT)).toBe(true);
    expect(isCanonicalProductPath(PRODUCT.id, PRODUCT)).toBe(false);
  });
});
