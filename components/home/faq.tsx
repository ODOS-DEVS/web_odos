"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/container";
import { cn } from "@/libs/cn";
import { FAQ_ITEMS, HOME_FAQ_IDS } from "@/libs/faq-content";

/**
 * Six questions, taken from the Help Centre rather than written beside it.
 *
 * This section used to hold its own list of eight, maintained separately from
 * `libs/faq-content.ts` — which is the set `/help` renders and which is kept
 * in step with the mobile app's own copy. Predictably they had drifted: this
 * one told shoppers they must sign in "before checkout", which the canonical
 * set does not say, and answered the delivery question with "standard, and
 * often express" where the canonical set quotes the real windows. A shopper
 * reading the home page and a shopper reading `/help` were being told
 * different things about the same marketplace.
 *
 * So there is one list now and this selects from it. The rest are a tap away,
 * which is the link this section never had.
 */
const SHOWN = HOME_FAQ_IDS.map((id) => FAQ_ITEMS.find((item) => item.id === id)).filter(
  (item): item is (typeof FAQ_ITEMS)[number] => Boolean(item),
);

export function Faq() {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section className="mt-24 py-16">
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
        <div>
          <h2 className="text-2xl font-semibold sm:text-3xl">Frequently Asked Questions</h2>
          <p className="mt-2 text-muted">Everything you need to know about ODOS</p>
          <a
            href="/help"
            className="press group mt-5 inline-flex items-center gap-1.5 text-sm font-semibold hover:text-accent"
          >
            Visit the Help Centre
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          </a>
        </div>

        <div className="rounded-3xl bg-surface px-5 shadow-2xl shadow-black/5 sm:px-6 dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
          {SHOWN.map((item, index) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className={cn("py-1", index !== 0 && "border-t border-dashed border-line")}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left text-sm font-semibold"
                >
                  {item.question}
                  <ChevronDown
                    className={cn("size-4 shrink-0 text-muted transition-transform duration-300 ease-out", isOpen && "rotate-180")}
                    aria-hidden
                  />
                </button>
                <div
                  className={cn(
                    "grid transition-[grid-template-rows] duration-300 ease-out",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <div className="overflow-hidden">
                    {/* The canonical answers are paragraphs, not one string —
                        a delivery answer that lists three speeds reads as
                        three lines and ran together as one. */}
                    <div className="space-y-2 pb-4 text-sm leading-6 text-muted">
                      {item.answer.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
