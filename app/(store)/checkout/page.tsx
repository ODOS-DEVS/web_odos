import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/checkout-view";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <Container className="py-8 sm:py-12">
      <h1 className="mb-6 text-3xl font-bold tracking-[-0.03em] sm:mb-8 sm:text-4xl">Checkout</h1>
      <CheckoutView />
    </Container>
  );
}
