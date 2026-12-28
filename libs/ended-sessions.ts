import { AUTH_ENDPOINTS, apiBaseUrl } from "@/libs/api-endpoint";

/**
 * Sign-ins this browser has left that the server may not have heard about yet.
 *
 * Signing out has to work at once, connection or not, but the key it leaves behind is good until the
 * server is told to refuse it. So the key is written down here first and sent until it is answered,
 * even if the tab is closed in between.
 */
const STORAGE_KEY = "odos-ended-sessions";
const RETRY_MS = 15_000;
const KEEP = 5;

let sending: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
// Used when storage is blocked, as in some private windows.
let unsaved: string[] = [];

function waiting(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    const list = Array.isArray(stored) ? stored.filter((t): t is string => typeof t === "string") : [];
    return [...new Set([...list, ...unsaved])];
  } catch {
    return unsaved;
  }
}

function keep(tokens: string[]) {
  try {
    if (tokens.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(STORAGE_KEY);
    unsaved = [];
  } catch {
    unsaved = tokens;
  }
}

/** True once ODOS itself has answered. A hotel Wi-Fi's sign-in page also says 200. */
async function tell(token: string) {
  try {
    const response = await fetch(`${apiBaseUrl()}${AUTH_ENDPOINTS.logout}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    });
    return response.ok && typeof ((await response.json()) as { message?: unknown } | null)?.message === "string";
  } catch {
    return false;
  }
}

async function sendAll() {
  if (timer) clearTimeout(timer);
  timer = null;
  let left = false;
  for (const token of waiting()) {
    if (await tell(token)) keep(waiting().filter((t) => t !== token));
    else left = true;
  }
  if (left) timer = setTimeout(() => void sendEndedSessions(), RETRY_MS);
}

/** Ends whatever is still waiting, and keeps trying while anything is left. */
export function sendEndedSessions() {
  sending ??= sendAll().finally(() => {
    sending = null;
  });
  return sending;
}

export function endSession(token: string) {
  keep([...waiting().filter((t) => t !== token), token].slice(-KEEP));
  // One already under way started without this key.
  void Promise.resolve(sending).then(() => sendEndedSessions());
}
