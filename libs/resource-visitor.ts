/**
 * An anonymous, random id for this browser, so view counts and "was this
 * helpful?" votes from signed-out visitors can be de-duplicated without
 * knowing who anyone is. Nothing about the person goes into it.
 */
const KEY = "odos-resource-visitor-v1";

export function visitorId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id || !/^[a-z0-9-]{16,64}$/i.test(id)) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Private mode or storage disabled: count without de-duplication.
    return undefined;
  }
}
