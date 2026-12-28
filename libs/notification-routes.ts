import type { AppNotification } from "@/types/notification";

/**
 * Where tapping a notification should go on the web.
 *
 * Mirrors the mobile app's `utils/activityNavigation.ts`, which is the canonical map — the same
 * backend emits the same `route_type` to both clients, so the two must agree about what
 * "vendor_order" means. Mobile route names are translated to web paths here.
 *
 * An unmapped route returns `null` and the row renders as plain text rather than a link that
 * goes nowhere.
 */
/**
 * The thread out of a chat notification's target.
 *
 * The backend sends `"{store_id}:{thread_id}"` — the store so a client can
 * tell which shop it belongs to, the thread so it can be opened. Only the
 * second half addresses a conversation.
 */
function threadId(target: string | null): string | null {
  if (!target) return null;
  const thread = target.split(":").pop()?.trim();
  return thread || null;
}

export function notificationHref(notification: AppNotification): string | null {
  const { routeType, routeTargetId, kind } = notification;
  const id = routeTargetId?.trim() || null;

  switch (routeType) {
    case "order":
      return id ? `/orders/${id}` : "/orders";
    case "booking":
      // The backend has always sent `route_type: "booking"` with the booking
      // id, and nothing here handled it -- so "Pay now" fell through to the
      // list below and landed the shopper on a page with no Pay button on it.
      return id ? `/account/bookings/${id}` : "/account?tab=bookings";
    case "orders":
      return "/orders";
    case "profile":
      return "/account";
    case "customer_wallet":
      return "/account?tab=wallet";
    case "customer_vouchers":
      return "/account?tab=vouchers";
    case "customer_chat":
      return threadId(id)
        ? `/account?tab=chats&thread=${threadId(id)}`
        : "/account?tab=chats";
    case "support_chat":
      return "/help/chat";
    case "vendor_order":
      return id ? `/seller/orders/${id}` : "/seller/orders";
    case "vendor_wallet":
      return "/seller/wallet";
    case "vendor_vouchers":
      return "/seller/vouchers";
    case "vendor_chat":
      // Both chat routes landed on the list and dropped the id the backend
      // had always sent, so "Message from Test User 26" opened an inbox and
      // left the vendor to find the conversation themselves.
      return threadId(id) ? `/seller/chats?thread=${threadId(id)}` : "/seller/chats";
    case "vendor_product":
      return id ? `/seller/products/${id}` : "/seller/products";
    case "negotiation":
      // Both sides share one route_type; the shopper's page is the safe default and the
      // seller workspace mirrors it, so a vendor landing here still sees their own view.
      return id ? `/account/negotiations/${id}` : "/account/negotiations";
    case "vendor_campaign":
      return "/seller/campaigns";
    case "vendor_campaign_submit":
      // The target is the campaign slug, so a campaign invitation opens that campaign's own
      // submission page rather than a generic list the vendor then has to search.
      return id ? `/seller/campaigns/${id}/submit` : "/seller/campaigns";
    case "vendor_flash_sale":
      return "/seller/flash-sales";
    // INT-004: a quotation is answered on the customer's Quotes tab and in the
    // provider's enquiries queue. Neither has a per-quote page.
    case "quotation":
      return "/account?tab=quotes";
    case "provider_quotation":
      return "/seller/bookings?queue=quotes";
    // Price-drop alerts open the product; saved-search digests open the
    // shopper's saved searches with that one highlighted.
    case "product":
      return id ? `/products/${encodeURIComponent(id)}` : "/wishlist";
    case "saved_search":
      return id ? `/account/saved-searches#saved-search-${encodeURIComponent(id)}` : "/account/saved-searches";
    default:
      break;
  }

  // No route named, so fall back on what the notification is about. Covers events the backend
  // emits without a destination — a settled payment, an approved application.
  if (kind.startsWith("withdrawal_") || kind.startsWith("payout_")) return "/seller/wallet";
  if (kind.startsWith("vendor_order")) return id ? `/seller/orders/${id}` : "/seller/orders";
  if (kind.startsWith("order_")) return id ? `/orders/${id}` : "/orders";
  if (kind.startsWith("booking_")) return id ? `/account/bookings/${id}` : "/account?tab=bookings";
  if (kind === "account_ready" || kind.startsWith("vendor_application") || kind === "vendor_rejected") {
    return "/account?tab=vendor";
  }
  if (kind.startsWith("negotiation")) return id ? `/account/negotiations/${id}` : "/account/negotiations";
  if (kind.startsWith("voucher")) return "/account?tab=vouchers";
  return null;
}

/** Broad grouping for the icon and tint, so a payout does not look like a chat message. */
export type NotificationTone = "order" | "money" | "message" | "promo" | "account" | "stock";

export function notificationTone(notification: AppNotification): NotificationTone {
  const k = notification.kind;
  if (k.startsWith("withdrawal_") || k.startsWith("payout_") || k.includes("payment") || k.includes("wallet")) {
    return "money";
  }
  if (k.includes("chat") || k.includes("message")) return "message";
  if (k.includes("negotiation") || k.includes("offer") || k.includes("quotation")) return "promo";
  if (k.includes("voucher") || k.includes("campaign") || k.includes("flash")) return "promo";
  if (k === "price_drop") return "promo";
  if (k.includes("stock") || k.includes("inventory")) return "stock";
  if (k.includes("order") || k.includes("booking") || k.includes("delivery")) return "order";
  return "account";
}
