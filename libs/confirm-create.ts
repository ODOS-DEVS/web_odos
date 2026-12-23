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
