import type { Metadata } from "next";
import { CheckoutResult } from "@/components/checkout/checkout-result";
import { first } from "@/libs/url";

export const metadata: Metadata = { title: "Payment result", robots: { index: false } };

export default async function CheckoutSuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  const raw = await searchParams;
  // The hosted payment page appends the reference as `reference` (and sometimes `trxref`).
  const reference = first(raw.reference) ?? first(raw.trxref);
  // Paying from the ODOS wallet settles server-side, so there is no provider
  // reference to verify and nothing to come back from. It used to skip this
  // screen entirely -- a toast saying "Order placed" and a jump to the order
  // page, which is exactly the "all I see is I have bought it" complaint. It
  // arrives here by order id instead and sees the same chain as everyone else.
  const orderId = first(raw.order);
  return <CheckoutResult reference={reference} orderId={orderId} />;
}
