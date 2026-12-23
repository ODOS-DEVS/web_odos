/**
 * Whether an image address is one ODOS controls.
 *
 * Mirrors the backend's `image_host_policy`, for a reason the backend cannot
 * solve on its own: that rule stops a *new* foreign URL being saved, but rows
 * already in the database keep rendering. The homepage was serving a campaign
 * banner hotlinked from a Brave search-proxy URL wrapping a
 * `img.magnific.com/premium-photo/...` stock photo -- probably licensed, and
 * being used commercially without a licence.
 *
 * Waiting for someone to edit that row means serving it until they do. So the
 * site refuses to render it, and falls back to the artwork it does own.
 *
 * Matched on the exact hostname. A substring check would accept
 * `res.cloudinary.com.evil.test`.
 */

const STATIC_ALLOWED_HOSTS = [
  "res.cloudinary.com",
  "odos.market",
  "www.odos.market",
  "staging.odos.market",
];

/**
 * Hosts this deployment's own object storage serves images from.
 *
 * The static list above was complete while Cloudinary was the only place an
 * upload could land. It silently stops being complete the moment the backend
 * has `S3_*` configured, because uploads then return URLs on the bucket's host
 * — and an unrecognised host is not an error here, it is a silent fallback to
 * generated artwork. The catalogue loses every photograph and nothing reports
 * a problem.
 *
 * Observed exactly that: four products uploaded to a local S3 endpoint, stored
 * correctly, every one rendering as a coloured tile with the product's initials.
 *
 * Comma-separated hostnames, no scheme and no port — `new URL().hostname` is
 * what this is compared against. Mirrors `allowed_image_hosts()` in the
 * backend's `image_host_policy.py`; keep the two in step.
 */
const MEDIA_HOSTS = (process.env.NEXT_PUBLIC_MEDIA_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

const ALLOWED_IMAGE_HOSTS = new Set([...STATIC_ALLOWED_HOSTS, ...MEDIA_HOSTS]);

export function isOwnedImage(src: string | null | undefined): boolean {
  if (!src) return false;

  const url = src.trim();
  if (!url) return false;

  // A path, not a host: an asset shipped with the app.
  if (url.startsWith("/") && !url.startsWith("//")) return true;

  try {
    const host = new URL(url.includes("//") ? url : `https://${url}`).hostname.toLowerCase();
    return ALLOWED_IMAGE_HOSTS.has(host);
  } catch {
    return false;
  }
}

/** The image if we own it, otherwise nothing — so a fallback can take over. */
export function ownedImageOrNull(src: string | null | undefined): string | null {
  return isOwnedImage(src) ? (src as string).trim() : null;
}
