import fs from "node:fs";
import { API_URL, stateFile, type Role } from "./env";

/**
 * Runtime discovery of real ids on staging so tests never hard-code a product/store/order that may
 * vanish. Everything here is read-only GETs.
 */

type Json = unknown;

async function getJson(path: string, token?: string): Promise<Json | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as Json;
  } catch {
    return null;
  }
}

function rows(body: Json | null): Record<string, unknown>[] {
  if (Array.isArray(body)) return body as Record<string, unknown>[];
  if (body && typeof body === "object") {
    const o = body as Record<string, unknown>;
    for (const key of ["items", "data", "results", "rows"]) if (Array.isArray(o[key])) return o[key] as Record<string, unknown>[];
  }
  return [];
}

const pick = (body: Json | null, key = "id"): string | undefined => {
  const row = rows(body).find((r) => typeof r[key] === "string" || typeof r[key] === "number");
  return row ? String(row[key]) : undefined;
};

/** Token captured in a role's storageState (localStorage), so we reuse the UI login instead of logging in twice. */
export function tokenFor(role: Role): string | undefined {
  try {
    const state = JSON.parse(fs.readFileSync(stateFile(role), "utf8")) as {
      origins: { origin: string; localStorage: { name: string; value: string }[] }[];
    };
    for (const origin of state.origins) {
      for (const item of origin.localStorage) {
        if (item.name === "odos_admin_token") return item.value;
        if (item.name === "odos-session") return (JSON.parse(item.value) as { token?: string }).token;
      }
    }
  } catch {
    /* no state yet */
  }
  return undefined;
}

export type Ids = Record<string, string | undefined>;

export async function discoverPublic(): Promise<Ids> {
  const [products, stores, categories, campaigns, services, resources] = await Promise.all([
    getJson("/catalog/products?limit=5"),
    getJson("/catalog/stores?limit=10"),
    getJson("/catalog/categories"),
    getJson("/catalog/campaigns"),
    getJson("/services?limit=5"),
    getJson("/resources?limit=5"),
  ]);
  // A store that actually has sections, for /stores/<slug>/sections/<section>.
  let storeWithSection: string | undefined;
  let section: string | undefined;
  for (const row of rows(stores)) {
    const found = pick(await getJson(`/catalog/stores/${row.id}/sections`), "slug");
    if (found) {
      storeWithSection = String(row.slug);
      section = found;
      break;
    }
  }
  return {
    storeWithSection,
    section,
    product: pick(products),
    store: pick(stores, "slug"),
    category: pick(categories, "slug"),
    campaign: pick(campaigns, "slug"),
    service: pick(services),
    resource: pick(resources, "slug"),
  };
}

export async function discoverShopper(): Promise<Ids> {
  const token = tokenFor("shopper");
  if (!token) return {};
  const [orders, negotiations, bookings] = await Promise.all([
    getJson("/orders", token),
    getJson("/negotiations", token),
    getJson("/bookings", token),
  ]);
  return { order: pick(orders), negotiation: pick(negotiations), booking: pick(bookings) };
}

export async function discoverVendor(): Promise<Ids> {
  const token = tokenFor("vendor");
  if (!token) return {};
  const [orders, products, campaigns, negotiations] = await Promise.all([
    getJson("/vendor/orders?limit=5", token),
    getJson("/vendor/products?limit=5", token),
    getJson("/vendor/campaigns", token),
    getJson("/negotiations", token),
  ]);
  return {
    vendorOrder: pick(orders),
    vendorProduct: pick(products),
    vendorCampaign: pick(campaigns, "slug"),
    vendorNegotiation: pick(negotiations),
  };
}

export async function discoverAdmin(): Promise<Ids> {
  const token = tokenFor("admin");
  if (!token) return {};
  const q = "?limit=5";
  const list = (p: string) => getJson(`/admin/${p}${q}`, token);
  const [orders, products, stores, users, reviews, resources, vendors, vouchers, payouts, returns, applications, categories, banners] =
    await Promise.all([
      list("orders"),
      list("products"),
      list("stores"),
      list("users"),
      list("reviews"),
      list("resources"),
      list("vendors"),
      list("vouchers"),
      list("payouts/withdrawals"),
      list("returns"),
      list("vendor-applications"),
      getJson("/admin/categories", token),
      list("promo-banners"),
    ]);
  return {
    adminOrder: pick(orders),
    adminProduct: pick(products),
    adminStore: pick(stores),
    adminUser: pick(users),
    adminReview: pick(reviews),
    adminResource: pick(resources),
    adminVendor: pick(vendors),
    adminVoucher: pick(vouchers),
    adminPayout: pick(payouts),
    adminReturn: pick(returns),
    adminApplication: pick(applications),
    adminCategory: pick(categories),
    adminBanner: pick(banners),
  };
}
