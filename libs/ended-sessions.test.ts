import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ok = () => ({ ok: true, json: async () => ({ message: "Signed out" }) });

describe("ended sessions", () => {
  let store: Map<string, string>;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    store = new Map();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sends the key that was signed out and forgets it once answered", async () => {
    const fetch = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetch);
    const { endSession } = await import("./ended-sessions");
    endSession("old-key");
    expect(store.get("odos-ended-sessions")).toContain("old-key");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/logout"),
      expect.objectContaining({ headers: { Authorization: "Bearer old-key" }, keepalive: true }),
    );
    expect(store.has("odos-ended-sessions")).toBe(false);
  });

  it("keeps trying until the server can be reached", async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(ok());
    vi.stubGlobal("fetch", fetch);
    const { endSession } = await import("./ended-sessions");
    endSession("old-key");
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get("odos-ended-sessions")).toContain("old-key");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(store.has("odos-ended-sessions")).toBe(false);
  });

  it("isn't fooled by another page answering for ODOS", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => { throw new SyntaxError("html"); } })));
    const { endSession } = await import("./ended-sessions");
    endSession("old-key");
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get("odos-ended-sessions")).toContain("old-key");
  });
});
