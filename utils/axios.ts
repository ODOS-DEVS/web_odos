import axios from "axios";
import { ACCOUNT_ENDPOINTS, ALL_AUTH_ENDPOINTS, UNAUTHENTICATED_ENDPOINTS, apiBaseUrl } from "@/libs/api-endpoint";
import { clearSession, getAccessToken } from "@/libs/auth-session";

declare module "axios" {
  interface AxiosRequestConfig {
    /** Never attach the bearer token to this request (login-style calls). */
    skipAuth?: boolean;
  }
}

/**
 * The one HTTP client for the backend, and the only file that imports axios. `services/http.ts` wraps
 * it (typed errors via `normalizeError` below, query cleanup) and every service goes through that
 * wrapper, so nothing else needs to import axios.
 *
 * - `baseURL`: server render calls the backend origin directly; the browser calls the same-origin
 *   `/api` path that `next.config.ts` proxies, because the backend only allows whitelisted browser
 *   origins (CORS). `apiBaseUrl()` picks the right one from `CONFIG`.
 * - `adapter`: on the server axios uses `fetch`, so Next.js's data cache (`next.revalidate`) applies to
 *   catalogue requests; the browser keeps the default XHR adapter.
 *
 * axios already sets "Content-Type: application/json" on its own whenever the request body is a plain
 * object (every request in this app), so there's no need to declare it as a default here.
 */
const Axios = axios.create({
  baseURL: apiBaseUrl(),
  timeout: 10000,
  adapter: typeof window === "undefined" ? "fetch" : undefined,
});

/**
 * Attach the access token, except on session-creating / recovery endpoints (login, signup, password
 * reset), where a stale token could make the backend reject perfectly valid credentials.
 */
Axios.interceptors.request.use((config) => {
  const skipToken = config.skipAuth || (config.url !== undefined && UNAUTHENTICATED_ENDPOINTS.includes(config.url));
  const token = skipToken ? null : getAccessToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

/**
 * There is no refresh endpoint, so a 401 on a request that carried a token means the session is over.
 * Session endpoints (e.g. logout) are excluded: a 401 there must not be mistaken for a fresh expiry.
 */
Axios.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const sent = error.config?.headers?.get("Authorization");
      const url = error.config?.url ?? "";
      // Only when it was this sign-in that was refused: a late answer to the one before must not sign
      // out whoever has signed in since.
      const current = sent === `Bearer ${getAccessToken()}`;
      if (current && !ALL_AUTH_ENDPOINTS.includes(url) && url !== ACCOUNT_ENDPOINTS.self) clearSession();
    }
    return Promise.reject(error);
  },
);

/**
 * Field names as a person would say them.
 *
 * Only the ones a shopper or vendor can actually see and act on; anything not
 * listed falls back to a message that does not name a field at all, which is
 * better than naming one they cannot find on the form.
 */
const FIELD_LABELS: Record<string, string> = {
  amount: "a price",
  quoted_amount: "a price",
  brief: "a description",
  description: "a description",
  statement: "a response",
  to_status: "a status",
  package_id: "a package",
  reason_code: "a reason",
  start_at: "a time",
  preferred_date: "a date",
  location_address: "an address",
  email: "a valid email address",
  phone_number: "a valid phone number",
  password: "a password",
};

/**
 * FastAPI returns `{detail: string}` or, for validation errors,
 * `{detail: [{msg, loc}]}`.
 *
 * The string form is ours and is written for a person -- "Choose a package to
 * continue." -- so it is shown as-is. The array form is Pydantic's and is
 * written for a developer: joining those put "Field required" and "value is
 * not a valid email address: The part after the @-sign is a special-use or
 * reserved name" into toasts a customer was expected to act on. A 422 is
 * nearly always a client bug anyway, so the most honest thing to say is which
 * field is wrong and nothing about the validator.
 */
function messageFromDetail(detail: unknown, status: number) {
  if (typeof detail === "string") return detail;

  if (Array.isArray(detail)) {
    const fields = detail
      .map((d) => {
        const loc = Array.isArray(d?.loc) ? d.loc : [];
        // `loc` is ["body", "amount"]; the field is the last string in it.
        const name = [...loc].reverse().find((part) => typeof part === "string" && part !== "body");
        return typeof name === "string" ? FIELD_LABELS[name] : undefined;
      })
      .filter((label): label is string => Boolean(label));

    const unique = [...new Set(fields)];
    if (unique.length === 1) return `Please add ${unique[0]} and try again.`;
    if (unique.length > 1) {
      return `Please check ${unique.slice(0, -1).join(", ")} and ${unique.at(-1)}, then try again.`;
    }
    return "Some details are missing or look wrong. Check the form and try again.";
  }

  return status >= 500 ? "The server had a problem. Please try again." : `Request failed (${status})`;
}

export type NormalizedAxiosError =
  | { type: "cancel" }
  | { type: "http"; status: number; message: string; detail: unknown }
  | { type: "network"; message: string }
  | { type: "unknown"; error: unknown };

/**
 * Turns anything axios can throw into a plain, axios-free shape. Keeps `axios.isCancel` /
 * `axios.isAxiosError` and the `AxiosError` shape (`error.response`, `error.code`) contained here, so
 * `services/http.ts` can build its `ApiError` without importing axios itself.
 */
export function normalizeError(error: unknown): NormalizedAxiosError {
  if (axios.isCancel(error)) return { type: "cancel" };
  if (!axios.isAxiosError(error)) return { type: "unknown", error };

  if (error.response) {
    const { status, data } = error.response;
    const detail = (data as { detail?: unknown } | undefined)?.detail;
    return { type: "http", status, message: messageFromDetail(detail, status), detail };
  }
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return { type: "network", message: "The server took too long to respond. Please try again." };
  }
  return { type: "network", message: "Can't reach the server. Check your connection and try again." };
}

export { Axios };
export default Axios;
