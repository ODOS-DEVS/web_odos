import Link from "next/link";
import { Check, Store, Wrench } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SUPPORT_EMAIL } from "@/libs/legal-content";

/**
 * The pitch to sellers and service providers.
 *
 * This page used to be the legal-document layout, which made the one page meant
 * to persuade read like terms and conditions. It now makes its case the way a
 * shopkeeper would want it made: what you get, what you do, what it costs, how
 * money reaches you. Every statement here is one `SELL_ON_ODOS` in
 * libs/legal-content.ts already makes -- no invented numbers, no testimonials.
 */

const APPLY_HREF = "/account?tab=vendor&apply=1";

const KINDS = [
  {
    icon: Store,
    title: "Shops",
    lead: "You sell physical or digital products: fashion, electronics, furniture, groceries, beauty.",
    points: ["A storefront on ODOS", "Stock and order management", "Delivery handled through ODOS"],
  },
  {
    icon: Wrench,
    title: "Service providers",
    lead: "You sell your work rather than goods: electricians, plumbers, caterers, tailors, photographers, tutors, mechanics.",
    points: ["A profile customers can find and book", "A diary for your bookings", "Quote requests, with no stock or shipping"],
  },
] as const;

const STEPS = [
  {
    title: "Apply from your ODOS account",
    body: "The form only asks what applies to you. A shop is asked about its category and market; a service provider about their trades, where the work happens and whether customers come to them.",
  },
  {
    title: "Verify who you are",
    body: "Everyone gives a Ghana Card number. Only the ODOS verification team sees it.",
  },
  {
    title: "Run it from Seller Center",
    body: "Approval turns the same account into a Seller Center. No second login, and you can switch back to shopping at any time.",
  },
] as const;

export function SellView() {
  return (
    <Container className="py-10 sm:py-16">
      {/* Opening: the offer in one sentence and the one action. No hero art,
          no stat bubbles -- the two kinds of business below are the substance. */}
      <header className="max-w-3xl">
        <h1 className="text-[2rem] leading-tight font-bold tracking-[-0.035em] text-balance sm:text-5xl">
          Sell products or offer your services on ODOS
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-foreground/80 sm:text-lg sm:leading-8">
          Bring your shop or your trade to a marketplace that already has the customers. Applying
          is free, there is no monthly fee, and you run everything from the account you already
          shop with.
        </p>
        <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center">
          <ButtonLink href={APPLY_HREF} size="lg" variant="accent">
            Start your application
          </ButtonLink>
          <ButtonLink href="#how-it-works" size="lg" variant="outline">
            How it works
          </ButtonLink>
        </div>
        <p className="mt-4 text-[13px] text-muted">
          Already approved?{" "}
          <Link href="/seller" className="inline-flex min-h-11 items-center text-foreground underline underline-offset-2 sm:min-h-0">
            Open Seller Center
          </Link>
        </p>
      </header>

      <section aria-labelledby="sell-kinds" className="mt-20 sm:mt-24">
        <h2 id="sell-kinds" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Two kinds of business, one account
        </h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-7 text-muted">
          You choose which you are when you apply. You can do both, and add the other later
          without applying again.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-10 border-t border-line pt-8 md:grid-cols-2 md:gap-0 md:divide-x md:divide-line">
          {KINDS.map(({ icon: Icon, title, lead, points }, index) => (
            <div key={title} className={index === 0 ? "md:pr-10" : "md:pl-10"}>
              <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
                <Icon className="size-5 text-muted" aria-hidden />
                {title}
              </h3>
              <p className="mt-3 text-[15px] leading-7 text-foreground/80">{lead}</p>
              <ul className="mt-5 space-y-2.5 text-[15px]">
                {points.map((point) => (
                  <li key={point} className="flex gap-2.5">
                    <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="sell-steps" className="mt-20 scroll-mt-24 sm:mt-24">
        <h2 id="sell-steps" className="text-xl font-semibold tracking-tight sm:text-2xl">
          How to start
        </h2>
        {/* A real sequence, so it is numbered. */}
        <ol className="mt-8 grid grid-cols-1 gap-8 border-t border-line pt-8 md:grid-cols-3 md:gap-10">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span className="text-sm font-semibold text-muted tabular-nums">Step {index + 1}</span>
              <h3 className="mt-1.5 text-[15px] font-semibold">{step.title}</h3>
              <p className="mt-2 text-[15px] leading-7 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="sell-money" className="mt-20 sm:mt-24">
        <h2 id="sell-money" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Costs and getting paid
        </h2>
        <dl className="mt-8 divide-y divide-line border-y border-line">
          <div className="grid grid-cols-1 gap-2 py-6 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10">
            <dt className="text-[15px] font-semibold">What it costs</dt>
            <dd className="max-w-prose text-[15px] leading-7 text-foreground/80">
              Applying is free and there is no monthly fee. ODOS takes a commission on what you
              complete, and the rate is shown in your Seller Center before you list anything.
            </dd>
          </div>
          <div className="grid grid-cols-1 gap-2 py-6 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10">
            <dt className="text-[15px] font-semibold">When you sell products</dt>
            <dd className="max-w-prose text-[15px] leading-7 text-foreground/80">
              Earnings land in your ODOS wallet as orders complete, and you withdraw from there.
              Order totals are calculated on our servers, so what a customer pays and what you are
              owed come from the same arithmetic.
            </dd>
          </div>
          <div className="grid grid-cols-1 gap-2 py-6 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10">
            <dt className="text-[15px] font-semibold">When you sell services</dt>
            <dd className="max-w-prose text-[15px] leading-7 text-foreground/80">
              Bookings are paid up front and held by ODOS until the customer confirms the work is
              done. The money is collected before you start, and released without you having to
              chase anyone for it.
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="sell-apply"
        className="mt-20 flex flex-col gap-6 rounded-2xl bg-surface-muted px-5 py-7 sm:mt-24 sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-10"
      >
        <div>
          <h2 id="sell-apply" className="text-xl font-semibold tracking-tight">
            Ready to apply?
          </h2>
          <p className="mt-1.5 max-w-xl text-[15px] leading-7 text-foreground/80">
            It takes one form. Questions first? Write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="break-words text-foreground underline underline-offset-2">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </div>
        <ButtonLink href={APPLY_HREF} size="lg" variant="primary" className="w-full shrink-0 sm:w-auto">
          Start your application
        </ButtonLink>
      </section>
    </Container>
  );
}
