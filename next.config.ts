import type { NextConfig } from "next";
import CONFIG from "./utils/config";

const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nobody else may show this site inside their own page. The second is for older browsers.
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  turbopack: {
    root: process.cwd(),
  },
  // The backend only allows whitelisted browser origins (CORS), so the browser calls the same-origin
  // `/api/*` and Next proxies it. Server-side fetches call the API directly. Remove once the deployed
  // origin is added to the backend's CORS_ORIGINS and you prefer direct calls.
  async rewrites() {
    return [{ source: `${CONFIG.API_PREFIX}/:path*`, destination: `${CONFIG.API_BASE_URL}${CONFIG.API_PREFIX}/:path*` }];
  },
  experimental: {
    // Uploads go through the `/api` rewrite above. Next's own limits (10 MB, 30 s) are smaller than what
    // the forms accept: 10 product photos of 20 MB each.
    proxyClientMaxBodySize: "210mb",
    proxyTimeout: 180_000,
  },
  // Some endpoints (e.g. /api/home-feed/) are defined with a trailing slash.
  skipTrailingSlashRedirect: true,
  images: {
    // Product, store and category images are hosted on Cloudinary, which resizes them itself.
    loader: "custom",
    loaderFile: "./libs/cloudinary-loader.ts",
  },
};

export default nextConfig;
