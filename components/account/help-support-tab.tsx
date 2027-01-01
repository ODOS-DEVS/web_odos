"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { FAQ_ITEMS } from "@/libs/faq-content";
import { CONTACT_METHODS } from "@/components/layout/contact-drawer";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useQueryParam } from "@/hooks/use-query-param";
import { cn } from "@/libs/cn";
import { LEGAL_EMAIL } from "@/libs/legal-content";
import { AccountSection } from "./account-section";

type PolicyId = "terms" | "privacy" | "shipping";

/**
 * What this panel can say for itself, and what it has to send you to read.
 *
 * Terms and privacy were three-sentence paraphrases of real policies living
 * elsewhere -- close enough to sound authoritative and short enough to be
 * wrong. They now link to the documents. Shipping stays inline because there is
 * no fuller version of it anywhere, so this is not a summary of anything.
 */
const POLICIES: Record<
  PolicyId,
  { label: string; title: string; subtitle: string; clauses: string[]; href?: string }
> = {
  terms: {
    label: "Terms",
    title: "Terms of service",
    subtitle: "How using the platform works — what ODOS does, what the seller does, and who you are buying from.",
    clauses: [],
    href: "/terms",
  },
  privacy: {
    label: "Privacy",
    title: "Privacy policy",
    subtitle: "What we collect, who else sees it, and what you can switch off or delete.",
    clauses: [],
    href: "/privacy",
  },
  shipping: {
    label: "Shipping",
    title: "Shipping policy",
    subtitle: "How orders get to you.",
    clauses: [
      "Items from shops near each other can arrive together in one visit. Shops that are far apart send their items separately, and you can follow each one.",
      "Delivery fees depend on how far you are from the shop and the delivery you choose at checkout. You always see the price before you pay.",
      "If a package is lost, damaged, or significantly delayed, open a request from the Returns tab and we'll coordinate a resolution with the vendor.",
    ],
  },
};

const POLICY_IDS = Object.keys(POLICIES) as PolicyId[];

function isPolicyId(value: string | null): value is PolicyId {
  return POLICY_IDS.some((id) => id === value);
}

function PolicyCenter() {
  // Kept in the URL (like the other account tabs) so refreshing doesn't drop back to "Terms".
  const [policyParam, setPolicyParam] = useQueryParam("policy");
  const policyId: PolicyId = isPolicyId(policyParam) ? policyParam : "terms";
  const policy = POLICIES[policyId];

  return (
    <AccountSection title="Policies" description="The rules for shopping, payments, privacy and delivery on ODOS.">
      <div role="group" aria-label="Policy" className="flex flex-wrap gap-2">
        {POLICY_IDS.map((id) => (
          <TogglePill key={id} selected={policyId === id} onClick={() => setPolicyParam(id === "terms" ? null : id)}>
            {POLICIES[id].label}
          </TogglePill>
        ))}
      </div>

      <div className="mt-5 max-w-prose">
        <h3 className="text-[15px] font-semibold">{policy.title}</h3>
        <p className="mt-1 text-sm text-muted">{policy.subtitle}</p>
        {policy.href ? (
          <Link
            href={policy.href}
            className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-2 hover:text-accent"
          >
            Read the full {policy.title.toLowerCase()}
          </Link>
        ) : (
          <ol className="mt-4 space-y-4">
            {policy.clauses.map((clause, index) => (
              <li key={clause} className="flex gap-3 text-sm leading-6 text-muted">
                <span className="font-medium text-foreground">{index + 1}.</span>
                {clause}
              </li>
            ))}
          </ol>
        )}
      </div>

      <p className="mt-6 text-sm text-muted">
        Legal enquiries:{" "}
        {/* Was legal@odosapp.com, a domain that returns 404. This is the
            address the published policies themselves give. */}
        <a href={`mailto:${LEGAL_EMAIL}`} className="font-medium break-all text-foreground underline underline-offset-2 hover:text-accent">
          {LEGAL_EMAIL}
        </a>
      </p>
    </AccountSection>
  );
}

export function HelpSupportTab() {
  return (
    <div>
      <AccountSection title="Contact us" description="Pick whichever is easiest. For a problem with an order, have the order number to hand.">
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {CONTACT_METHODS.map(({ icon: Icon, tone, title, subtitle, href, external }) => (
            <li key={title}>
              <a
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="group flex min-h-14 items-center gap-3 px-4 py-3.5 hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", tone)}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="block text-[13px] break-words text-muted">{subtitle}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted group-hover:text-foreground" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </AccountSection>

      <AccountSection title="Common questions">
        <div className="divide-y divide-line border-y border-line">
          {/* The same answers /help and the mobile app give. This used to
              import a second, separately-written list from the home page. */}
          {FAQ_ITEMS.map((item) => (
            <details key={item.id} className="group py-2">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-sm marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-medium">{item.question}</span>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <div className="mt-1 mb-2 max-w-prose space-y-2 text-sm leading-6 text-muted">
                {item.answer.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </details>
          ))}
        </div>
      </AccountSection>

      <PolicyCenter />
    </div>
  );
}
