/**
 * Creates with an `Idempotency-Key` (UX-015, A5-R6). One key per form
 * submission, reused on every retry: the API returns the first record for a
 * repeated key, so a retry after a lost response can never make a duplicate.
 *
 * Retried with the same key: no response at all (status 0), and 409 "This is
 * still being saved" (the first attempt hasn't finished). Any other answer is
 * final and rethrown.
 */
export function isStillSaving(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { status, message } = error as { status?: unknown; message?: unknown };
  return status === 409 && typeof message === "string" && /still being saved/i.test(message);
}

export async function createIdempotently<T>(
  create: (idempotencyKey: string) => Promise<T>,
  idempotencyKey: string,
  { attempts = 4, wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)) }: {
    attempts?: number;
    wait?: (ms: number) => Promise<void>;
  } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await create(idempotencyKey);
    } catch (error) {
      const retryable = isNoResponse(error) || isStillSaving(error);
      if (!retryable || attempt >= attempts) throw error;
      await wait(1500 * attempt);
    }
  }
}

/** A fresh key for one form submission. */
export function newIdempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Was it saved after all? (UX-015)
 *
 * On a slow connection the client gives up on a create before the server
 * finishes, and the record is often saved anyway. The form used to say "The
 * server took too long… Please try again", so the seller tried again and got
 * a duplicate product, or a 409 on a vendor application after typing 30 fields
 * a second time.
 *
 * When a create fails with no response (status 0), the caller looks for what
 * it just tried to create. If it is there, that counts as success. Only when
 * it is missing, or the lookup also fails, is the original error rethrown.
 * Any response from the server (4xx/5xx) is a real answer and is rethrown
 * at once.
 */
export function isNoResponse(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { status?: unknown }).status === 0;
}

export async function createConfirmingOnTimeout<T, R>(
  create: () => Promise<T>,
  findSaved: () => Promise<R | null | undefined>,
): Promise<T | R> {
  try {
    return await create();
  } catch (error) {
    if (!isNoResponse(error)) throw error;
    let saved: R | null | undefined = null;
    try {
      saved = await findSaved();
    } catch {
      throw error;
    }
    if (saved) return saved;
    throw error;
  }
}

/** A product with this name that was created or changed after the attempt began. */
export function findRecentByName<P extends { name: string; updatedAt?: string | null; createdAt?: string | null }>(
  rows: P[],
  name: string,
  startedAt: number,
): P | undefined {
  const wanted = name.trim().toLowerCase();
  // A minute of slack covers clock skew between the browser and the API.
  const since = startedAt - 60_000;
  return rows.find((row) => {
    if (row.name.trim().toLowerCase() !== wanted) return false;
    const stamp = Date.parse(row.createdAt ?? row.updatedAt ?? "");
    return Number.isFinite(stamp) && stamp >= since;
  });
}
