import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Lightbulb, Plus } from "lucide-react";
import { cn } from "@/libs/cn";
import { ownedImageOrNull } from "@/libs/image-host";
import { parseInline, tableOfContents } from "@/libs/resource-body";
import type { ResourceBlock } from "@/types/resources";

/**
 * Text with its three permitted kinds of markup, as React elements. There is
 * no HTML path: whatever an editor typed is text unless the parser made it a
 * <strong>, <em> or a link it has already vetted.
 */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((t, i) => {
        switch (t.type) {
          case "bold":
            return <strong key={i} className="font-semibold text-foreground">{t.text}</strong>;
          case "italic":
            return <em key={i}>{t.text}</em>;
          case "link":
            return t.external ? (
              <a
                key={i}
                href={t.href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-medium text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
              >
                {t.text}
                <ExternalLink className="ml-0.5 inline size-3 align-baseline" aria-hidden />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <Link
                key={i}
                href={t.href}
                className="font-medium text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
              >
                {t.text}
              </Link>
            );
          default:
            return <span key={i}>{t.text}</span>;
        }
      })}
    </>
  );
}

function BodyImage({ url, alt, className }: { url: string; alt: string; className?: string }) {
  const src = ownedImageOrNull(url);
  if (!src) return null;
  return (
    <div className={cn("relative aspect-[16/10] overflow-hidden rounded-xl border border-line bg-surface-muted", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 768px) 720px, 100vw"
        unoptimized={!src.includes("res.cloudinary.com")}
        className="object-contain"
      />
    </div>
  );
}

/**
 * The article body. Headings, and step and question lists that open a part of
 * the article, carry the anchors the "On this page" list links to.
 */
export function ResourceBody({ blocks, className }: { blocks: ResourceBlock[]; className?: string }) {
  const anchors = new Map(tableOfContents(blocks).map((t) => [t.block, t.id]));
  return (
    <div className={cn("space-y-6 text-[15px] leading-7 break-words text-foreground/90 sm:text-base sm:leading-[1.8]", className)}>
      {blocks.map((block, i) => {
        const id = anchors.get(i);
        switch (block.type) {
          case "paragraph":
            return (
              <p key={i}>
                <InlineText text={block.text} />
              </p>
            );
          case "heading":
            return (
              <h2
                key={i}
                id={id}
                className="scroll-mt-28 pt-6 text-xl leading-snug font-semibold tracking-tight text-foreground sm:text-[1.375rem]"
              >
                {block.text}
              </h2>
            );
          case "tip":
            return (
              <aside key={i} className="border-l-2 border-line py-0.5 pl-4 sm:pl-5">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Lightbulb className="size-4 text-muted" aria-hidden />
                  Tip
                </p>
                <p className="mt-1 text-[15px] leading-7 text-foreground/85">
                  <InlineText text={block.text} />
                </p>
              </aside>
            );
          case "image":
            return (
              <figure key={i}>
                <BodyImage url={block.url} alt={block.caption ?? ""} />
                {block.caption && <figcaption className="mt-2 text-[13px] text-muted">{block.caption}</figcaption>}
              </figure>
            );
          case "list":
            return (
              <ul key={i} className="list-disc space-y-2 pl-5 marker:text-muted">
                {block.items.map((item, j) => (
                  <li key={j} className="pl-1">
                    <InlineText text={item} />
                  </li>
                ))}
              </ul>
            );
          case "steps":
            return (
              <ol key={i} id={id} className="scroll-mt-28 space-y-5">
                {block.items.map((step, j) => (
                  <li key={j} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4">
                    <span
                      aria-hidden
                      className="mt-0.5 grid size-7 place-items-center rounded-full border border-line text-[13px] font-semibold text-foreground/80 tabular-nums"
                    >
                      {j + 1}
                    </span>
                    <div className="min-w-0">
                      {step.title && <h3 className="text-[15px] leading-7 font-semibold text-foreground sm:text-base">{step.title}</h3>}
                      {step.text && (
                        <p>
                          <InlineText text={step.text} />
                        </p>
                      )}
                      {step.imageUrl && <BodyImage url={step.imageUrl} alt={step.title} className="mt-3" />}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "qa":
            return (
              <div key={i} id={id} className="scroll-mt-28 divide-y divide-line border-y border-line">
                {block.items.map((qa, j) => (
                  <details key={j} className="group">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-[15px] leading-6 font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
                      {qa.q}
                      <Plus className="mt-1 size-4 shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden />
                    </summary>
                    <p className="-mt-1 pr-8 pb-4 text-[15px] leading-7 text-foreground/80">
                      <InlineText text={qa.a} />
                    </p>
                  </details>
                ))}
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
