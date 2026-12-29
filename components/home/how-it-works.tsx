"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Bike, CreditCard, LifeBuoy, PackageSearch, RotateCcw, ShoppingBag } from "lucide-react";
import { Container } from "@/components/ui/container";
import { cn } from "@/libs/cn";

/**
 * The one thing about ODOS that needs explaining before someone buys: a single
 * basket becomes several packages, each travelling on its own.
 *
 * Told as a picture of an actual order rather than three paragraphs: a cart
 * holding items from three shops, one checkout, and the three packages that
 * leave from it, each with its own progress. The numbered steps sit under the
 * part of the picture they describe, because they are a sequence and the
 * picture is that sequence.
 *
 * The shops and items in the illustration are examples, and say so; nothing
 * here claims to be a real order.
 *
 * Motion: the routes from checkout to each package draw once when the section
 * first comes into view, and each package's progress fills to its stage. That
 * is the only automatic movement, and it does not run for anyone who prefers
 * reduced motion.
 */

const VENDORS = [
  {
    shop: "Adjoa’s Fabrics",
    rider: "The shop’s own rider",
    item: "Kente print, 6 yards",
    status: "Delivered",
    progress: 1,
    dot: "bg-orange-500",
    bar: "bg-orange-500",
    stroke: "stroke-orange-500",
  },
  {
    shop: "Kumasi Gadgets",
    rider: "An ODOS rider",
    item: "Wireless earbuds",
    status: "On the way",
    progress: 0.66,
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    stroke: "stroke-emerald-500",
  },
  {
    shop: "Glow Beauty",
    rider: "An ODOS rider",
    item: "Shea butter set",
    status: "Packed",
    progress: 0.33,
    dot: "bg-sky-500",
    bar: "bg-sky-500",
    stroke: "stroke-sky-500",
  },
] as const;

const steps = [
  {
    title: "Shop many vendors at once",
    body: "Add items from as many stores as you like. Your cart keeps each vendor’s items together.",
  },
  {
    title: "Check out once",
    body: "One address, one payment. Each vendor packs its part, and the delivery fee is shown before you pay.",
  },
  {
    title: "Get it your way",
    body: "A shop’s own rider or an ODOS rider brings it, or you collect it yourself. Items from shops near each other can come in one visit.",
  },
];

/**
 * Four assurances, each a link to the thing that proves it. Nothing is
 * promised that ODOS does not do; the delivery windows live in the FAQ.
 */
const assurances = [
  { icon: BadgeCheck, title: "Verified vendors", body: "ODOS checks a business before its badge appears.", href: "/stores" },
  { icon: PackageSearch, title: "Every package tracked", body: "Each vendor’s part of your order has its own status.", href: "/orders" },
  { icon: RotateCcw, title: "Returns and refunds", body: "Report a problem with a delivered item and we review it.", href: "/returns" },
  { icon: LifeBuoy, title: "Real people to ask", body: "Message a vendor, or reach ODOS directly.", href: "/help" },
];

export function HowItWorks() {
  const diagram = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = diagram.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section aria-labelledby="how-it-works-heading" className="mt-16 bg-surface-muted py-16 text-foreground sm:mt-24 sm:py-24">
      <Container>
        <div className="max-w-2xl">
          <h2
            id="how-it-works-heading"
            className="text-3xl font-bold tracking-[-0.035em] text-balance sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]"
          >
            One cart. One checkout. Delivered to you.
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-7 text-muted text-pretty">
            Buy from as many shops as you like and pay once. ODOS turns your order into a package per vendor and
            lets you follow each one to your door.
          </p>
        </div>

        {/* The picture. Three columns on wide screens, stacked on phones. */}
        <div
          ref={diagram}
          data-shown={shown || undefined}
          className="group/diagram mt-12 grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.15fr)] lg:gap-0"
        >
          {/* 1. The cart */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <ShoppingBag className="size-4 text-muted" aria-hidden />
                Your cart
              </span>
              <span className="text-xs text-muted">3 shops, 3 items</span>
            </div>
            <ul className="mt-5 space-y-2.5">
              {VENDORS.map((vendor) => (
                <li
                  key={vendor.shop}
                  className="flex items-center gap-3 rounded-lg border border-line px-3.5 py-3"
                >
                  <span className={cn("size-2.5 shrink-0 rounded-full", vendor.dot)} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{vendor.item}</span>
                    <span className="block truncate text-xs text-muted">from {vendor.shop}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* 2. Checkout, and the routes out of it */}
          <div className="relative flex items-center justify-center lg:h-full lg:w-56">
            {/* Wide screens: one line in, three routes out to the packages. */}
            <svg
              viewBox="0 0 224 300"
              preserveAspectRatio="none"
              className="absolute inset-0 hidden size-full lg:block"
              aria-hidden
            >
              <path d="M0 150 H112" className="fill-none stroke-foreground/25" strokeWidth="2" />
              {VENDORS.map((vendor, index) => {
                const y = [52, 150, 248][index];
                return (
                  <path
                    key={vendor.shop}
                    d={`M112 150 C 160 150, 168 ${y}, 224 ${y}`}
                    pathLength={1}
                    className={cn(
                      "fill-none [stroke-dasharray:1] [stroke-dashoffset:1] group-data-[shown]/diagram:[stroke-dashoffset:0]",
                      "transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none motion-reduce:[stroke-dashoffset:0]",
                      vendor.stroke,
                    )}
                    style={{ transitionDelay: `${200 + index * 160}ms` }}
                    strokeWidth="2"
                  />
                );
              })}
            </svg>
            {/* Phones: a plain rule down to the packages. */}
            <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-line lg:hidden" />
            <div className="relative z-10 my-2 flex items-center gap-2.5 rounded-lg bg-foreground px-4 py-2.5 text-sm font-semibold text-background ring-[6px] ring-surface-muted">
              <CreditCard className="size-4" aria-hidden />
              One checkout
            </div>
          </div>

          {/* 3. A package per vendor */}
          <ul className="space-y-3">
            {VENDORS.map((vendor, index) => (
              <li key={vendor.shop} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted">
                    <Bike className="size-4 text-foreground/70" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">Package from {vendor.shop}</span>
                    <span className="block text-xs text-muted">{vendor.rider} brings it</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-foreground/75">
                    {vendor.status}
                  </span>
                </div>
                <div
                  className="mt-4 h-1.5 overflow-hidden rounded-full bg-foreground/10"
                  role="img"
                  aria-label={`${vendor.status}: step ${Math.round(vendor.progress * 3)} of 3`}
                >
                  <div
                    className={cn(
                      "h-full origin-left scale-x-0 rounded-full transition-transform duration-700 ease-out group-data-[shown]/diagram:scale-x-[var(--p)] motion-reduce:scale-x-[var(--p)] motion-reduce:transition-none",
                      vendor.bar,
                    )}
                    style={{ ["--p" as string]: vendor.progress, transitionDelay: `${700 + index * 160}ms` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-xs text-muted">Example order. Shops and items are for illustration.</p>

        {/* The same three moments, in words, under the part of the picture each describes. */}
        <ol className="mt-12 grid grid-cols-1 gap-8 border-t border-line pt-10 lg:grid-cols-3 lg:gap-10">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-foreground/25 text-sm font-semibold tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold tracking-[-0.015em]">{step.title}</span>
                <span className="mt-1.5 block max-w-[22rem] text-sm leading-6 text-muted text-pretty">
                  {step.body}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <ul className="mt-12 grid grid-cols-1 gap-x-10 gap-y-6 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {assurances.map((item) => (
            <li key={item.title}>
              <Link
                href={item.href}
                className="group flex h-full items-start gap-3 rounded-md"
              >
                <item.icon className="mt-0.5 size-[1.15rem] shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold underline-offset-4 group-hover:underline">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-[13px] leading-5 text-muted text-pretty">{item.body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
