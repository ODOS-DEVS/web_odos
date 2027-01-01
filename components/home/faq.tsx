"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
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
    <section className="mt-16 sm:mt-24">
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] lg:gap-16">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Common questions</h2>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted">Ordering, delivery and returns. Anything else is in the Help Centre.</p>
          <a
            href="/help"
            className="mt-4 inline-flex items-center gap-0.5 text-sm font-medium underline underline-offset-4 decoration-line hover:decoration-foreground"
          >
            Visit the Help Centre
          </a>
        </div>

        <div className="border-t border-line">
          {SHOWN.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${item.id}`}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[15px] font-medium"
                >
                  {item.question}
                  <ChevronDown
                    className={cn("size-4 shrink-0 text-muted transition-transform duration-300 ease-out motion-reduce:transition-none", isOpen && "rotate-180")}
                    aria-hidden
                  />
                </button>
                <div
                  id={`faq-answer-${item.id}`}
                  inert={!isOpen}
                  className={cn(
                    "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <div className="overflow-hidden">
                    {/* The canonical answers are paragraphs, not one string —
                        a delivery answer that lists three speeds reads as
                        three lines and ran together as one. */}
                    <div className="max-w-[65ch] space-y-2 pb-5 text-[15px] leading-7 text-muted sm:text-sm sm:leading-6">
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
