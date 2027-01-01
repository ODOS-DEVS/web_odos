import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Mail } from "lucide-react";
import { Container } from "@/components/ui/container";
import {
  LEGAL_EMAIL,
  type LegalBlock,
  type LegalDocument,
} from "@/libs/legal-content";

function Block({ block }: { block: LegalBlock }) {
  if (block.kind === "text") {
    return <p className="mt-3 first:mt-0">{block.body}</p>;
  }

  return (
    <ul className="mt-3 space-y-2.5 first:mt-0">
      {block.items.map((item) => (
        <li key={item.term ?? item.body} className="flex gap-2.5">
          {/* A bullet drawn rather than a list-style marker, so a wrapped line
              aligns under the text instead of under the dot. */}
          <span
            className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-muted/50"
            aria-hidden
          />
          <span>
            {item.term ? (
              <>
                <strong className="font-medium text-foreground">{item.term}:</strong>{" "}
              </>
            ) : null}
            {item.body}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A policy, set to be read.
 *
 * These were only ever served from the API host while the website linked to
 * `/privacy` and `/terms` relatively — so every link to them 404'd. They are
 * real pages here now.
 *
 * Measured rather than full width: legal text is the one thing on this site
 * somebody reads top to bottom, and a 65-character line is where that stops
 * being work. The contents list is sticky on a wide screen because the question
 * people arrive with is usually one section, not the whole document.
 */
export function LegalDocumentView({ document, action }: { document: LegalDocument; action?: ReactNode }) {
  const other = document.slug === "privacy" ? "terms" : "privacy";
  const otherLabel = other === "terms" ? "Terms of Service" : "Privacy Policy";

  return (
    <Container className="py-10 sm:py-14">
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
        <nav
          aria-label="On this page"
          className="hidden lg:block lg:sticky lg:top-24 lg:self-start"
        >
          <p className="text-[13px] font-medium text-muted">On this page</p>
          <ul className="mt-3">
            {document.sections.map((section) => (
              <li key={section.heading}>
                <a
                  href={`#${slug(section.heading)}`}
                  className="block border-l border-line py-1 pl-3 text-sm text-muted transition-colors hover:border-foreground hover:text-foreground"
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <article className="min-w-0 max-w-[65ch]">
          <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
            {document.title}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">{document.lede}</p>
          {action && <div className="mt-5">{action}</div>}

          {/* Phones and tablets: the side contents list folds into the top of
              the page, so a single section is one tap away instead of a long
              scroll. Native <details>, so it works without script. */}
          <details className="group mt-6 rounded-xl border border-line lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
              On this page
              <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <ul className="border-t border-line py-1">
              {document.sections.map((section) => (
                <li key={section.heading}>
                  <a
                    href={`#${slug(section.heading)}`}
                    className="flex min-h-11 items-center px-4 text-[15px] text-muted hover:text-foreground"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ul>
          </details>

          <div className="mt-10 space-y-10">
            {document.sections.map((section) => (
              <section key={section.heading} id={slug(section.heading)} className="scroll-mt-24">
                <h2 className="text-lg font-semibold tracking-tight">{section.heading}</h2>
                <div className="mt-2 text-[15px] leading-7 text-foreground/85 sm:text-base">
                  {section.blocks.map((block, index) => (
                    <Block key={index} block={block} />
                  ))}
                </div>
              </section>
            ))}
          </div>

          <section className="mt-14 border-t border-line pt-8">
            <h2 className="text-base font-semibold">Questions about this?</h2>
            <p className="mt-1 text-sm text-muted">
              A real person reads this inbox. For anything about a specific order, use{" "}
              <Link href="/help" className="underline underline-offset-4 hover:text-foreground">
                help and support
              </Link>{" "}
              instead.
            </p>
            <a
              href={`mailto:${LEGAL_EMAIL}`}
              className="press mt-4 inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium break-all hover:border-foreground/40 hover:bg-surface-muted/60"
            >
              <Mail className="size-4 shrink-0" aria-hidden />
              {LEGAL_EMAIL}
            </a>
          </section>

          <p className="mt-8 text-sm text-muted">
            Also worth reading:{" "}
            <Link
              href={`/${other}`}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {otherLabel}
            </Link>
          </p>
        </article>
      </div>
    </Container>
  );
}

/** Stable heading anchors, so a link to a section survives a copy edit of the prose. */
function slug(heading: string) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
