import Link from "next/link";
import { ArrowRight, BadgeCheck, CreditCard, LifeBuoy, PackageSearch, RotateCcw, Store, Truck } from "lucide-react";
import { Container } from "@/components/ui/container";

const steps = [
  {
    icon: Store,
    title: "Shop many vendors at once",
    body: "Add items from as many stores as you like. Your cart keeps each vendor’s items together.",
  },
  {
    icon: CreditCard,
    title: "Check out once",
    body: "One address, one payment. We split your order into a package for each vendor behind the scenes.",
  },
  {
    icon: Truck,
    title: "Each vendor delivers",
    body: "Vendors pack and send their own part with their own riders, so you can follow every package on its own.",
  },
];

/**
 * Four assurances, each one a link to the thing that proves it.
 *
 * This is what stands in for the customer-reviews section the brief asks for.
 * That section cannot be built honestly: there are **no reviews on ODOS** —
 * every product in the catalogue reports zero, every store rating is 0.0, and
 * there is no marketplace-wide reviews endpoint to read from. Writing
 * testimonials is out of the question, so the trust on this page is the kind
 * a shopper can go and check.
 *
 * Every claim here is therefore a capability with a page behind it, and the
 * page is linked. Nothing is promised that ODOS does not do: no buyer
 * guarantee, no payment protection, no delivery pledge — the delivery answer
 * lives in the FAQ, where it quotes the real windows.
 */
const assurances = [
  {
    icon: BadgeCheck,
    title: "Verified vendors",
    body: "ODOS checks a business before its badge appears.",
    href: "/stores",
  },
  {
    icon: PackageSearch,
    title: "Every package tracked",
    body: "Each vendor's part of your order has its own status.",
    href: "/orders",
  },
  {
    icon: RotateCcw,
    title: "Returns and refunds",
    body: "Report a problem with a delivered item and we review it.",
    href: "/returns",
  },
  {
    icon: LifeBuoy,
    title: "Real people to ask",
    body: "Message a vendor, or reach ODOS directly.",
    href: "/help",
  },
];

export function HowItWorks() {
  return (
    <section className="mt-24 border-y border-line bg-surface-muted/40 py-16 sm:py-20">
      <Container>
        <p className="inline-flex rounded-full bg-accent-soft px-3 py-1 text-[0.65rem] font-bold tracking-[0.16em] text-accent uppercase">
          How it works
        </p>
        <h2 className="mt-3 max-w-2xl text-2xl font-bold tracking-[-0.035em] sm:text-3xl">
          How one order reaches you from many vendors
        </h2>
        <ol className="mt-8 grid gap-4 sm:mt-10 md:grid-cols-3 md:gap-5">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="group rounded-[1.4rem] border border-line bg-surface p-6 shadow-[0_10px_26px_rgba(22,20,15,0.06)] transition-transform duration-200 ease-[var(--ease-snap)] hover:-translate-y-1 motion-reduce:transform-none motion-reduce:transition-none sm:p-7"
            >
              <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent transition-transform duration-200 ease-[var(--ease-snap)] group-hover:-translate-y-0.5 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">
                <step.icon className="size-5" strokeWidth={2.25} aria-hidden />
              </span>
              <p className="mt-6 text-[0.65rem] font-bold tracking-[0.14em] text-muted uppercase">
                Step {index + 1}
              </p>
              <h3 className="mt-1.5 text-base font-bold tracking-[-0.02em]">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>

        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {assurances.map((item) => (
            <li key={item.title}>
              <Link
                href={item.href}
                className="press group flex h-full items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-foreground/40"
              >
                <item.icon className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={2.1} aria-hidden />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {item.title}
                    <ArrowRight
                      className="size-3.5 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                  <span className="mt-1 block text-[13px] leading-5 text-muted">{item.body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
