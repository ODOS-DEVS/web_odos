import type { BusinessOffering } from "../types/catalog";
import type { CtaRequirement, ResourceAudience, ResourceCta } from "../types/resources";
import { safeHref } from "./resource-body";

/**
 * Who is reading, as far as Resources cares, and where a resource's call to
 * action can honestly send them.
 *
 * The rule the hub keeps: never link someone into a page they cannot use. A
 * guide to vouchers whose button opens `/seller/vouchers` is a dead end for a
 * shopper -- the seller centre turns them away -- so a reader who lacks what
 * the CTA needs is told what it needs and offered the step that gets them
 * there (sign in, or apply to sell) instead.
 */

export type ResourceViewer = {
  signedIn: boolean;
  /** Approved vendor: the seller centre is open to them. */
  isVendor: boolean;
  /** What the vendor's store trades in. Empty when unknown or not a vendor. */
  offerings: BusinessOffering[];
  /** Applied but not (yet) approved: pending, rejected or suspended. */
  hasApplied?: boolean;
};

export const GUEST: ResourceViewer = { signedIn: false, isVendor: false, offerings: [] };

/** The audiences a viewer belongs to, mirroring the server's own rule. */
export function viewerAudiences(viewer: ResourceViewer): ResourceAudience[] {
  const out: ResourceAudience[] = ["everyone", "shoppers"];
  if (!viewer.isVendor) return out;
  // A store from before business types existed sells products.
  const does = viewer.offerings.length ? viewer.offerings : ["products"];
  const products = does.includes("products");
  const services = does.includes("services");
  if (products) out.push("product_vendors");
  if (services) out.push("service_providers");
  if (products && services) out.push("hybrid_vendors");
  return out;
}

export function meetsRequirement(viewer: ResourceViewer, requires: CtaRequirement): boolean {
  switch (requires) {
    case "none":
      return true;
    case "signed_in":
      return viewer.signedIn;
    case "vendor":
      return viewer.signedIn && viewer.isVendor;
    case "product_vendor":
      return viewer.signedIn && viewer.isVendor && viewerAudiences(viewer).includes("product_vendors");
    case "service_provider":
      return viewer.signedIn && viewer.isVendor && viewerAudiences(viewer).includes("service_providers");
    default:
      return false;
  }
}

export type ResolvedCta =
  | { state: "open"; label: string; href: string; external: boolean }
  | { state: "needs"; label: string; reason: string; action: { label: string; href: string } };

const loginHref = (next: string) => `/login?next=${encodeURIComponent(next)}`;

/** Where a non-vendor goes to start selling: the application when signed in, the pitch when not. */
export const APPLY_HREF = "/account?tab=vendor&apply=1";
export const SELL_HREF = "/sell";

/**
 * What a CTA should do for this viewer, or null when there is nothing safe to show.
 *
 * `returnTo` is the page the reader is on, so signing in brings them back to it
 * rather than to the home page.
 */
export function resolveCta(
  cta: ResourceCta | null | undefined,
  viewer: ResourceViewer,
  returnTo: string,
): ResolvedCta | null {
  if (!cta) return null;
  const href = safeHref(cta.href);
  if (!href || !cta.label.trim()) return null;
  if (meetsRequirement(viewer, cta.requires)) {
    return { state: "open", label: cta.label, href, external: !href.startsWith("/") };
  }

  if (!viewer.signedIn) {
    const forSellers = cta.requires !== "signed_in";
    return {
      state: "needs",
      label: cta.label,
      reason: forSellers
        ? `This is part of the Seller Centre. Sign in with your vendor account to ${lower(cta.label)}.`
        : `Sign in to ${lower(cta.label)}.`,
      action: { label: "Sign in", href: loginHref(returnTo) },
    };
  }

  if (!viewer.isVendor) {
    if (viewer.hasApplied) {
      return {
        state: "needs",
        label: cta.label,
        reason: "This opens once your vendor account is approved.",
        action: { label: "Check your application", href: "/account?tab=vendor" },
      };
    }
    const what =
      cta.requires === "service_provider"
        ? "for businesses that offer services on ODOS"
        : cta.requires === "product_vendor"
          ? "for businesses that sell products on ODOS"
          : "for ODOS vendors";
    return {
      state: "needs",
      label: cta.label,
      reason: `This is ${what}. Apply to sell and it will be ready for you once you're approved.`,
      action: { label: "Start selling on ODOS", href: APPLY_HREF },
    };
  }

  // An approved vendor whose store does the other kind of business.
  if (cta.requires === "service_provider") {
    return {
      state: "needs",
      label: cta.label,
      reason: "Your store doesn't offer services yet. Switch services on in the Seller Centre to use this.",
      action: { label: "Start offering services", href: "/seller/services" },
    };
  }
  return {
    state: "needs",
    label: cta.label,
    reason: "Your store is set up for services only. Ask ODOS support to review your shop for selling products.",
    action: { label: "Ask ODOS support", href: "/help/chat" },
  };
}

function lower(label: string) {
  const t = label.trim();
  return t.charAt(0).toLowerCase() + t.slice(1);
}
