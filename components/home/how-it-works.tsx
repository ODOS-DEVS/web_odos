import Link from "next/link";
import { BadgeCheck, LifeBuoy, PackageSearch, RotateCcw } from "lucide-react";
import { Container } from "@/components/ui/container";

/**
 * The one thing about ODOS that needs explaining before someone buys: a single
 * basket becomes several packages, each travelling on its own.
 *
 * It is a sequence, so it is drawn as one — numbered, and joined by a rule
 * that runs through the numbers. Three bordered boxes side by side said
 * "here are three features"; a shopper has to understand that step two causes
 * step three, and equal-weight cards actively hide that.
 *
 * What was removed, and why:
 *
 * - **The "HOW IT WORKS" pill.** The heading beneath it already said so, in
 *   words a person would use.
 * - **The "STEP 1 / 2 / 3" labels.** The numeral in the badge is the same
 *   information with one element instead of two.
 * - **The step icons.** A shop, a card and a van, next to a numeral, a title
 *   and a sentence — four layers each saying the same thing. The numbers carry
 *   the order and the words carry the meaning.
 * - **The card chrome.** The dead space inside those boxes was most of their
 *   height. Without it the rule does the structural work and the section is
 *   shorter than the content it holds.
 */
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
 * Four assurances, each a link to the thing that proves it.
 *
 * This is what stands in for the customer-reviews section the brief asks for.
 * That cannot be built honestly: every product in the catalogue reports zero
 * reviews, every store rating is 0.0, and there is no marketplace-wide reviews
 * endpoint. Writing testimonials is out of the question, so the trust offered
 * here is the kind a shopper can go and check.
 *
 * Icons stay on these, unlike the steps above: four parallel things being
 * scanned benefit from a distinguishing mark, where three ordered ones do not.
 * Nothing is promised that ODOS does not do — no buyer guarantee, no payment
 * protection, no delivery pledge. The delivery answer lives in the FAQ, where
 * it quotes the real windows.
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
    body: "Each vendor’s part of your order has its own status.",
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
        <h2 className="max-w-xl text-2xl font-bold tracking-[-0.035em] text-balance sm:text-3xl">
          How one order reaches you from many vendors
        </h2>

        <ol className="mt-10 grid gap-x-5 gap-y-9 md:grid-cols-3">
          {steps.map((step, index) => {
            const last = index === steps.length - 1;
            return (
              /* Stacked, the steps become a timeline: the number sits in a
                 gutter and the text is indented past it, so the rule has a
                 column of its own to run down. Without the indent the rule
                 crossed every line of body copy, which is worse than having
                 no rule at all. Side by side there is no gutter to keep, so
                 the padding and the absolute badge are both dropped at `md`. */
              <li key={step.title} className="relative pl-14 md:pl-0">
                {/* The rule is the sequence — between the numbers across a row,
                    down through them when stacked. Offsets match the grid gaps
                    above and the badge's own radius; change one, change both. */}
                {!last && (
                  <span
                    aria-hidden
                    className="absolute top-5 left-[1.25rem] hidden border-t border-dashed border-line md:block md:-right-5 md:left-[2.9rem]"
                  />
                )}
                {!last && (
                  <span
                    aria-hidden
                    className="absolute top-11 bottom-[-2.5rem] left-[1.25rem] border-l border-dashed border-line md:hidden"
                  />
                )}

                <span className="absolute top-0 left-0 z-10 grid size-10 place-items-center rounded-full bg-accent text-base font-bold text-accent-foreground tabular-nums md:static">
                  {index + 1}
                </span>
                <h3 className="max-w-[18rem] text-base font-bold tracking-[-0.02em] text-pretty md:mt-4">{step.title}</h3>
                <p className="mt-2 max-w-[22rem] text-sm leading-6 text-muted text-pretty">{step.body}</p>
              </li>
            );
          })}
        </ol>

        {/* Quieter than the steps on purpose: the sequence is what this
            section is for, and these are the reassurances a shopper checks
            afterwards. No borders and no arrows appended to the titles —
            the whole row is links, and four arrows in a row is decoration
            pretending to be affordance. */}
        <ul className="mt-14 grid gap-x-5 gap-y-6 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {assurances.map((item) => (
            <li key={item.title}>
              <Link
                href={item.href}
                className="press group -m-2 flex h-full items-start gap-3 rounded-xl p-2 transition-colors hover:bg-surface"
              >
                <item.icon className="mt-0.5 size-[1.15rem] shrink-0 text-accent" strokeWidth={2.1} aria-hidden />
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
