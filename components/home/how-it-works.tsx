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
    item: "Kente print, 6 yards",
    status: "Delivered",
    progress: 1,
    dot: "bg-orange-400",
    bar: "bg-orange-400",
    stroke: "stroke-orange-400",
  },
  {
    shop: "Kumasi Gadgets",
    item: "Wireless earbuds",
    status: "On the way",
    progress: 0.66,
    dot: "bg-emerald-400",
    bar: "bg-emerald-400",
    stroke: "stroke-emerald-400",
  },
  {
    shop: "Glow Beauty",
    item: "Shea butter set",
    status: "Packed",
    progress: 0.33,
    dot: "bg-sky-400",
    bar: "bg-sky-400",
    stroke: "stroke-sky-400",
  },
] as const;

const steps = [
  {
    title: "Shop many vendors at once",
    body: "Add items from as many stores as you like. Your cart keeps each vendor’s items together.",
  },
  {
    title: "Check out once",
    body: "One address, one payment. We split your order into a package for each vendor behind the scenes.",
  },
  {
    title: "Each vendor delivers",
    body: "Vendors pack and send their own part with their own riders, so you can follow every package on its own.",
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
    <section aria-labelledby="how-it-works-heading" className="mt-24 bg-neutral-950 py-16 text-white sm:py-24">
      <Container>
        <div className="max-w-2xl">
          <h2
            id="how-it-works-heading"
            className="text-3xl font-bold tracking-[-0.035em] text-balance sm:text-4xl lg:text-5xl"
          >
            One cart. One checkout. Every vendor delivers.
          </h2>
          <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-white/65 text-pretty">
            Buy from as many shops as you like and pay once. ODOS turns your order into a package per vendor and
            lets you follow each one to your door.
          </p>
        </div>

        {/* The picture. Three columns on wide screens, stacked on phones. */}
        <div
          ref={diagram}
          data-shown={shown || undefined}
          className="group/diagram mt-12 grid items-center gap-6 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.15fr)] lg:gap-0"
        >
          {/* 1. The cart */}
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <ShoppingBag className="size-4 text-orange-300" aria-hidden />
                Your cart
              </span>
              <span className="text-xs text-white/50">3 shops, 3 items</span>
            </div>
            <ul className="mt-5 space-y-2.5">
              {VENDORS.map((vendor) => (
                <li
                  key={vendor.shop}
                  className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3"
                >
                  <span className={cn("size-2.5 shrink-0 rounded-full", vendor.dot)} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{vendor.item}</span>
                    <span className="block truncate text-xs text-white/50">from {vendor.shop}</span>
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
              <path d="M0 150 H112" className="fill-none stroke-white/25" strokeWidth="2" />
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
            <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-white/15 lg:hidden" />
            <div className="relative z-10 my-2 flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-neutral-950 shadow-[0_0_0_6px_rgba(255,255,255,0.06)]">
              <CreditCard className="size-4" aria-hidden />
              One checkout
            </div>
          </div>

          {/* 3. A package per vendor */}
          <ul className="space-y-3">
            {VENDORS.map((vendor, index) => (
              <li key={vendor.shop} className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.07]">
                    <Bike className="size-4 text-white/80" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">Package from {vendor.shop}</span>
                    <span className="block text-xs text-white/50">Their own rider, its own tracking</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1 text-xs font-medium">
                    {vendor.status}
                  </span>
                </div>
                <div
                  className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"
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
        <p className="mt-4 text-xs text-white/40">Example order. Shops and items are for illustration.</p>

        {/* The same three moments, in words, under the part of the picture each describes. */}
        <ol className="mt-12 grid gap-8 border-t border-white/10 pt-10 lg:grid-cols-3 lg:gap-10">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange-400 text-sm font-bold text-neutral-950 tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-base font-bold tracking-[-0.02em]">{step.title}</span>
                <span className="mt-1.5 block max-w-[22rem] text-sm leading-6 text-white/60 text-pretty">
                  {step.body}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {assurances.map((item) => (
            <li key={item.title}>
              <Link
                href={item.href}
                className="press group flex h-full items-start gap-3 rounded-2xl border border-white/10 p-4 transition-colors hover:border-white/30 hover:bg-white/[0.04]"
              >
                <item.icon className="mt-0.5 size-[1.15rem] shrink-0 text-orange-300" strokeWidth={2.1} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold underline-offset-4 group-hover:underline">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-[13px] leading-5 text-white/55 text-pretty">{item.body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
