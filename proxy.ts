import { NextResponse, type NextRequest } from "next/server";

/**
 * Sign-in calls reach the API from this site's server, so the API can't tell visitors apart and
 * would count them all as one. With the key both sides share, it believes the address sent here.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete("x-odos-client-ip");
  headers.delete("x-odos-site-key");

  const key = process.env.SITE_PROXY_KEY?.trim();
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (key && address) {
    headers.set("x-odos-client-ip", address);
    headers.set("x-odos-site-key", key);
  }
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/api/auth/:path*" };
