"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { FAQ_ITEMS } from "@/libs/faq-content";
import { CONTACT_METHODS } from "@/components/layout/contact-drawer";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useQueryParam } from "@/hooks/use-query-param";
import { cn } from "@/libs/cn";
import { LEGAL_EMAIL } from "@/libs/legal-content";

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
    title: "Terms of Service",
    subtitle: "How using the platform works — what ODOS does, what the seller does, and who you are buying from.",
    clauses: [],
    href: "/terms",
  },
  privacy: {
    label: "Privacy",
    title: "Privacy Policy",
    subtitle: "What we collect, who else sees it, and what you can switch off or delete.",
    clauses: [],
    href: "/privacy",
  },
  shipping: {
    label: "Shipping",
    title: "Shipping Policy",
    subtitle: "How orders get to you.",
    clauses: [
      "Each vendor ships its own items; a single order may arrive in separate packages with separate tracking.",
      "Delivery fees and timelines are set per vendor based on your region and the delivery speed you choose at checkout.",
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
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-semibold tracking-normal">Policy center</h2>
      <p className="mt-1 text-sm text-muted">Transparent policies for shopping, payments, privacy and delivery on ODOS.</p>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-line pb-5">
        {POLICY_IDS.map((id) => (
          <TogglePill key={id} selected={policyId === id} onClick={() => setPolicyParam(id === "terms" ? null : id)}>
            {POLICIES[id].label}
          </TogglePill>
        ))}
      </div>

      <div className="mt-5">
        <h3 className="text-base font-semibold">{policy.title}</h3>
        <p className="mt-1 text-sm text-muted">{policy.subtitle}</p>
        {policy.href ? (
          <Link
            href={policy.href}
            className="press mt-4 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-foreground"
          >
            Read the full policy
            <ChevronRight className="size-4" aria-hidden />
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

      <div className="mt-6 border-t border-line pt-5 text-center">
        <p className="text-sm text-muted">For legal enquiries</p>
        {/* Was legal@odosapp.com, a domain that returns 404. This is the
            address the published policies themselves give. */}
        <a href={`mailto:${LEGAL_EMAIL}`} className="press text-sm font-semibold hover:underline">
          {LEGAL_EMAIL}
        </a>
      </div>
    </div>
  );
}

export function HelpSupportTab() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {CONTACT_METHODS.map(({ icon: Icon, tone, title, subtitle, href, external }) => (
          <a
            key={title}
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="press group flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-5 hover:border-foreground"
          >
            <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", tone)}>
              <Icon className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="mt-0.5 block text-xs text-muted">{subtitle}</span>
            </span>
          </a>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-normal">Frequently asked questions</h2>
        <p className="mt-1 text-sm text-muted">Everything you need to know about ODOS</p>
        <div className="mt-2 divide-y divide-line">
          {/* The same answers /help and the mobile app give. This used to
              import a second, separately-written list from the home page. */}
          {FAQ_ITEMS.map((item) => (
            <details key={item.id} className="group py-4 first:pt-0 last:pb-0">
              <summary className="press flex cursor-pointer list-none items-center justify-between gap-4 marker:hidden [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-medium">{item.question}</span>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
              </summary>
              <div className="mt-2.5 space-y-2 text-sm leading-6 text-muted">
                {item.answer.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>

      <PolicyCenter />
    </div>
  );
}
