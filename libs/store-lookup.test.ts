import { describe, expect, it, vi } from "vitest";
import type { Store } from "@/types/catalog";
import { isCanonicalStoreSlug, resolveStoreBySlug } from "./store-lookup";

/** Shape of services/http `ApiError` (that module needs the app's path aliases). */
class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

const provider = { id: "st-9", slug: "adom-home-services", offerings: ["services"] } as unknown as Store;

describe("resolveStoreBySlug", () => {
  it("asks the single-store endpoint for the slug instead of scanning the store list", async () => {
    // INT-002: the list drops services-only providers, so the page must not depend on it.
    const fetchStore = vi.fn().mockResolvedValue(provider);
    await expect(resolveStoreBySlug("adom-home-services", fetchStore)).resolves.toBe(provider);
    expect(fetchStore).toHaveBeenCalledWith("adom-home-services");
  });

  it("treats an unknown slug as not found", async () => {
    const fetchStore = vi.fn().mockRejectedValue(new ApiError(404, "That store was not found."));
    await expect(resolveStoreBySlug("nobody", fetchStore)).resolves.toBeUndefined();
  });

  it("does not turn an API outage into 'this business does not exist'", async () => {
    const fetchStore = vi.fn().mockRejectedValue(new ApiError(502, "Bad gateway"));
    await expect(resolveStoreBySlug("adom-home-services", fetchStore)).rejects.toBeInstanceOf(ApiError);
  });

  it("does not call the API for an empty slug", async () => {
    const fetchStore = vi.fn();
    await expect(resolveStoreBySlug("  ", fetchStore)).resolves.toBeUndefined();
    expect(fetchStore).not.toHaveBeenCalled();
  });
});

describe("isCanonicalStoreSlug", () => {
  it("is false for a store addressed by id, so the page redirects to the slug", () => {
    expect(isCanonicalStoreSlug(provider, "adom-home-services")).toBe(true);
    expect(isCanonicalStoreSlug(provider, "st-9")).toBe(false);
  });
});
