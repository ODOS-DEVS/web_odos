"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Compass, FileText, Mail, MessageCircle, MessageSquare, Phone, RotateCcw, Search, ShieldCheck, Store } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SUPPORT_EMAIL } from "@/libs/odos-contact";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/libs/cn";
import { FAQ_CATEGORIES, FAQ_ITEMS } from "@/libs/faq-content";
import { ODOS_PHONE_DISPLAY, ODOS_PHONE_TEL, ODOS_WHATSAPP_URL } from "@/libs/odos-contact";

/** ODOS's own support channels, not a store's. */


/**
 * These used to be relative links to pages that only existed on the API host, so
 * all three 404'd. Terms and privacy are real pages here now, built from one
 * content module — one copy of a legal document is still the only safe number.
 *
 * The "Support centre" entry is gone: it pointed at a backend page covering the
 * same ground as this one, so it was this page linking to a worse copy of
 * itself.
 */
const LEGAL = [
  { href: "/returns", label: "Returns, refunds and delivery", icon: RotateCcw },
  { href: "/terms", label: "Terms of service", icon: FileText },
  { href: "/privacy", label: "Privacy policy", icon: ShieldCheck },
  { href: "/sell", label: "Selling on ODOS", icon: Store },
];

/** "Get started" -> "get-started": an id with a space breaks aria-labelledby, which splits on spaces. */
const topicId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function FaqRow({ item }: { item: (typeof FAQ_ITEMS)[number] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-line">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center gap-3 py-3.5 text-left hover:text-foreground/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className="min-w-0 flex-1 text-[15px] font-medium">{item.question}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="max-w-prose pb-5 sm:pr-7">
          {item.answer.map((line) => (
            <p key={line} className="mt-2 text-[15px] leading-7 text-foreground/80 first:mt-0">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function HelpView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | "all">("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.some((line) => line.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of FAQ_ITEMS) map.set(item.category, (map.get(item.category) ?? 0) + 1);
    return map;
  }, []);

  // Browsing (no search, no topic picked) groups answers under their topic, the
  // way a help centre is read. Searching or filtering gives one flat list.
  const browsing = category === "all" && !query.trim();
  const groups = browsing
    ? FAQ_CATEGORIES.map((name) => ({ name, items: rows.filter((item) => item.category === name) })).filter(
        (group) => group.items.length > 0,
      )
    : [];

  const chip = (active: boolean) =>
    cn(
      "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:h-9",
      active ? "border-foreground bg-foreground text-background" : "border-line text-foreground/80 hover:border-foreground/40 hover:text-foreground",
    );

  return (
    <Container className="py-8 sm:py-12">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Help centre</h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">
          Answers about ordering, delivery, payment, vouchers and returns. If yours isn’t here, the ODOS team is a
          message away.
        </p>

        <div className="relative mt-6">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search help"
            placeholder="Search, for example “refund” or “delivery fee”"
            enterKeyHint="search"
            className="h-12 w-full rounded-lg border border-line bg-surface pr-4 pl-10 text-base placeholder:text-muted/80 focus:border-foreground focus:ring-1 focus:ring-foreground focus:outline-none sm:text-[15px]"
          />
        </div>
        {/* On a phone the contact options sit below every answer, so the way
            to a person is offered up here as well. */}
        <p className="mt-3 text-sm text-muted lg:hidden">
          Can’t find it?{" "}
          <Link href="/help/chat" className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-2">
            Message the ODOS team
          </Link>
        </p>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-12 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-16">
        <div className="min-w-0">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Topics">
            <button type="button" onClick={() => setCategory("all")} aria-pressed={category === "all"} className={chip(category === "all")}>
              All topics
            </button>
            {FAQ_CATEGORIES.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setCategory(name)}
                aria-pressed={category === name}
                className={chip(category === name)}
              >
                {name}
                <span className={cn("tabular-nums", category === name ? "text-background/70" : "text-muted")}>
                  {counts.get(name)}
                </span>
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <div className="mt-8 border-t border-line py-6">
              <EmptyState
                icon={<Search className="size-6 text-muted" aria-hidden />}
                iconBadge
                title="No answer matches"
                description="Try different words, or contact the ODOS team and we’ll help directly."
              />
            </div>
          ) : browsing ? (
            <div className="mt-8 space-y-12">
              {groups.map((group) => (
                <section key={group.name} aria-labelledby={`faq-${topicId(group.name)}`}>
                  <h2 id={`faq-${topicId(group.name)}`} className="text-lg font-semibold tracking-tight">
                    {group.name}
                  </h2>
                  <div className="mt-2 border-t border-line">
                    {group.items.map((item) => (
                      <FaqRow key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="mt-8" aria-label="Answers">
              <p className="text-[13px] text-muted tabular-nums" aria-live="polite">
                {rows.length} {rows.length === 1 ? "answer" : "answers"}
              </p>
              <div className="mt-2 border-t border-line">
                {rows.map((item) => (
                  <FaqRow key={item.id} item={item} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-10 lg:sticky lg:top-24 lg:self-start">
          <section aria-labelledby="help-contact">
            <h2 id="help-contact" className="text-[15px] font-semibold">
              Contact the ODOS team
            </h2>
            <p className="mt-1 text-sm text-muted">Messages are the fastest way to a person who can act on your account.</p>
            {/* First, and the only one that reaches a person who can act on
                an account. Email is slower and the phone is not always
                answered; this is the one with a record attached. */}
            <Link
              href="/help/chat"
              className="press mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-foreground px-4 text-sm font-medium text-background hover:bg-foreground/85"
            >
              <MessageSquare className="size-4" aria-hidden />
              Message the ODOS team
            </Link>
            <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="flex min-h-11 items-center gap-2.5 py-2.5 hover:text-accent">
                  <Mail className="size-4 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 truncate">{SUPPORT_EMAIL}</span>
                </a>
              </li>
              <li>
                <a href={ODOS_PHONE_TEL} className="flex min-h-11 items-center gap-2.5 py-2.5 hover:text-accent">
                  <Phone className="size-4 shrink-0 text-muted" aria-hidden />
                  {ODOS_PHONE_DISPLAY}
                </a>
              </li>
              <li>
                <a href={ODOS_WHATSAPP_URL} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5 py-2.5 hover:text-accent">
                  <MessageCircle className="size-4 shrink-0 text-muted" aria-hidden />
                  WhatsApp the same number
                </a>
              </li>
              <li>
                <Link href="/account?tab=chats" className="flex min-h-11 items-center gap-2.5 py-2.5 hover:text-accent">
                  <MessageSquare className="size-4 shrink-0 text-muted" aria-hidden />
                  Your conversations
                </Link>
              </li>
              <li>
                {/* Was using the Phone icon, which now belongs to the actual
                    phone number above. */}
                <Link href="/orders" className="flex min-h-11 items-center gap-2.5 py-2.5 hover:text-accent">
                  <Store className="size-4 shrink-0 text-muted" aria-hidden />
                  Message a store about an order
                </Link>
              </li>
            </ul>
          </section>

          <section aria-labelledby="help-policies">
            <h2 id="help-policies" className="text-[15px] font-semibold">
              Policies
            </h2>
            <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
              {LEGAL.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className="group flex min-h-11 items-center gap-2.5 py-2.5 hover:text-accent">
                    <Icon className="size-4 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0 flex-1">{label}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* Answers fix a problem; Resources shows how things work. Someone
              reading FAQs is often one walkthrough away from not needing one. */}
          <section aria-labelledby="help-resources">
            <h2 id="help-resources" className="flex items-center gap-2 text-[15px] font-semibold">
              <Compass className="size-4 text-muted" aria-hidden />
              Guides and videos
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Step-by-step guides for shopping, selling and offering services on ODOS.
            </p>
            <Link href="/resources" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-2 hover:text-accent">
              Browse resources
            </Link>
          </section>
        </aside>
      </div>
    </Container>
  );
}
