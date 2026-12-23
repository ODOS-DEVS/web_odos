import { describe, expect, it } from "vitest";
import { createConfirmingOnTimeout, createIdempotently, findRecentByName } from "./confirm-create";

const timeout = Object.assign(new Error("The server took too long to respond. Please try again."), { status: 0 });
const conflict = Object.assign(new Error("Name taken"), { status: 409 });

describe("createConfirmingOnTimeout (UX-015)", () => {
  it("returns the saved record when the create timed out but the record exists", async () => {
    const saved = { id: "p1" };
    await expect(createConfirmingOnTimeout(() => Promise.reject(timeout), async () => saved)).resolves.toBe(saved);
  });

  it("rethrows the timeout when nothing was saved, or the lookup fails too", async () => {
    await expect(createConfirmingOnTimeout(() => Promise.reject(timeout), async () => null)).rejects.toBe(timeout);
    await expect(
      createConfirmingOnTimeout(() => Promise.reject(timeout), () => Promise.reject(new Error("down"))),
    ).rejects.toBe(timeout);
  });

  it("does not second-guess a real server answer", async () => {
    let looked = false;
    await expect(
      createConfirmingOnTimeout(() => Promise.reject(conflict), async () => {
        looked = true;
        return { id: "x" };
      }),
    ).rejects.toBe(conflict);
    expect(looked).toBe(false);
  });
});

describe("findRecentByName", () => {
  const started = Date.parse("2026-12-23T01:55:00Z");
  it("matches the same name saved after the attempt began, not an older namesake", () => {
    const rows = [
      { id: "old", name: "Sold Out Sandals", updatedAt: "2026-12-20T10:00:00Z" },
      { id: "new", name: "sold out sandals ", updatedAt: "2026-12-23T01:55:26Z" },
    ];
    expect(findRecentByName(rows, "Sold Out Sandals", started)?.id).toBe("new");
    expect(findRecentByName(rows.slice(0, 1), "Sold Out Sandals", started)).toBeUndefined();
  });
});

describe("createIdempotently (UX-015, A5-R6)", () => {
  const stillSaving = Object.assign(new Error("This is still being saved. Wait a moment and check again."), { status: 409 });
  const noWait = { wait: async () => {} };

  it("retries a lost response and a still-saving 409 with the same key", async () => {
    const keys: string[] = [];
    const answers = [timeout, stillSaving];
    const result = await createIdempotently(async (key) => {
      keys.push(key);
      const next = answers.shift();
      if (next) throw next;
      return { id: "p1" };
    }, "key-1", noWait);
    expect(result).toEqual({ id: "p1" });
    expect(keys).toEqual(["key-1", "key-1", "key-1"]);
  });

  it("rethrows a real answer at once", async () => {
    let calls = 0;
    await expect(createIdempotently(async () => { calls++; throw conflict; }, "k", noWait)).rejects.toBe(conflict);
    expect(calls).toBe(1);
  });

  it("gives up after the last attempt", async () => {
    let calls = 0;
    await expect(createIdempotently(async () => { calls++; throw timeout; }, "k", { attempts: 3, ...noWait })).rejects.toBe(timeout);
    expect(calls).toBe(3);
  });
});
