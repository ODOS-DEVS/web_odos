import type { DeliverySpeed } from "./delivery";
import type { ReturnRequest } from "./returns";

export type { DeliverySpeed };

/**
 * UI-level status. The API exposes free-text `vendor_status` / `delivery_status` per package with no
 * documented enum, so `services/mappers.ts` normalises them onto this set defensively.
 */
export type FulfilmentStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  /** Packed and waiting at the shop, on an order the shopper collects. */
  | "ready_to_collect"
  | "out_for_delivery"
  | "delivered"
  | "delayed"
  /** Waiting to go out again: the shopper asked for a new time, or the package is back at the shop. */
  | "rescheduled"
  | "cancelled";

export type TrackingEvent = {
  at: string;
  label: string;
  /**
   * The raw status the API recorded, kept so code can match on it.
   *
   * `label` is display copy — a vendor's free-text note overrides it — so anything that
   * searched the label for a word like "Delivered" silently stopped matching the moment
   * someone typed a note. Two places were doing exactly that to find a delivery date.
   */
  status: string;
  /** customer | vendor | admin | system. Who moved it, for the detail line. */
  actorRole: string;
  /** The package it is about, when it is about one. */
  packageId: string | null;
};

export type OrderItem = {
  id: string;
  productId: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  size: string | null;
  color: string | null;
  /** The seller accepts returns for this line. The API refuses a return otherwise. */
  returnable: boolean;
  /**
   * Whether a shopper could still buy this product.
   *
   * The line renders from its own snapshot either way; this only decides
   * whether the title is a link. `null` means the response did not say, which
   * reads as "link it" -- never as "gone", or every order placed before the
   * backend reported this would look like a graveyard.
   */
  available: boolean | null;
};

/** One package per vendor per order — the unit of fulfilment. */
/**
 * An ODOS rider's delivery of one package, as the shopper sees it. The rider's phone is only sent
 * while they're bringing the package, and the drop-off code only to the order's owner between
 * pickup and handover.
 */
export type OrderDelivery = {
  /** Raw status; `deliveryStep(status, "shopper")` turns it into words. */
  status: string;
  /** The server's own wording, used only for a status this app doesn't know. */
  stepLabel: string | null;
  riderFirstName: string | null;
  vehicleType: string | null;
  riderPhone: string | null;
  dropoffCode: string | null;
  etaMinutes: number | null;
};

export type OrderPackage = {
  id: string;
  number: number;
  storeId: string | null;
  storeName: string;
  status: FulfilmentStatus;
  items: OrderItem[];
  itemsSubtotal: number;
  discountShare: number;
  deliveryFee: number;
  deliveryFeeWaived: boolean;
  eta: string | null;
  problem: string | null;
  /** Set once the vendor hands the bag to a rider — before this there is nothing to confirm. */
  dispatchedAt: string | null;
  deliveredAt: string | null;
  rescheduleRequestedAt: string | null;
  rescheduleNote: string | null;
  /** Null when no rider delivery exists for this package (the shop delivers itself, or not yet). */
  delivery: OrderDelivery | null;
  /** Packages with the same number arrive together, with one ODOS rider. */
  tripGroup: number | null;
  /** When the shop says it will be packed. */
  readyBy: string | null;
  /** Read out to the shop's own person, or at the counter. Only the order's owner gets it. */
  handoverCode: string | null;
  /** Too many wrong tries: the shopper needs a new code. */
  handoverCodeLocked: boolean;
};

/** One attempt to return money, with the arithmetic that produced it. */
export type OrderRefund = {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  status: string;
  itemsAmount: number;
  deliveryAmount: number;
  discountWithheld: number;
  gatewayFeeWithheld: number;
  reasonNote: string | null;
  /** Only present once the money has actually moved. */
  providerReference: string | null;
  failureReason: string | null;
  confirmedAt: string | null;
  createdAt: string;
};

export type Order = {
  id: string;
  number: string;
  placedAt: string;
  status: FulfilmentStatus;
  /**
   * The API's own order-level status -- `pending_payment`, `processing` or
   * `cancelled` -- kept raw and separate from `status`, which is a rollup of
   * the packages and says nothing about whether the order may be cancelled.
   */
  lifecycle: string;
  /**
   * The order-level vendor stage, raw. This is the exact field the API's own
   * cancellation rule reads, so client-side gating mirrors the server instead
   * of inferring intent from the `packages` rollup.
   */
  vendorStage: string;
  paymentStatus: string;
  paymentLabel: string;
  /** When the money actually arrived. Null until it has. */
  paidAt: string | null;
  deliveryMethod: string;
  /** The day promised at checkout, as YYYY-MM-DD. */
  deliverOn: string | null;
  /** Someone other than the shopper who will take the delivery. */
  receiverName: string | null;
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  packages: OrderPackage[];
  timeline: TrackingEvent[];
  /** 1–5 once the shopper has rated the delivery; null until then. */
  deliveryRating: number | null;
  deliveryProblem: string | null;
  rescheduleRequestedAt: string | null;
  rescheduleNote: string | null;
  /**
   * Cancellation and refund as their own dimensions, because they are separate
   * facts: an order can be cancelled, paid for, and still awaiting its money back.
   * "none" / "not_applicable" when nothing has happened.
   */
  cancellationStatus: "none" | "requested" | "completed" | "rejected";
  cancellationRequestedAt: string | null;
  cancellationReasonCode: string | null;
  cancellationDecisionNote: string | null;
  refundStatus:
    | "not_applicable"
    | "pending"
    | "approved"
    | "processing"
    | "successful"
    | "failed"
    | "partially_refunded";
  refunds: OrderRefund[];
  /** Return/exchange/refund requests the shopper has filed against this order. */
  returnRequests: ReturnRequest[];
  address: {
    name: string;
    phone: string;
    street: string;
    city: string;
    region: string;
  };
  /** The address is on the rider's map, not only written down. */
  hasMapPin: boolean;
};
