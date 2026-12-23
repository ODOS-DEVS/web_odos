import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ExternalLink, Lightbulb } from "lucide-react";
import { cn } from "@/libs/cn";
import { ownedImageOrNull } from "@/libs/image-host";
import { parseInline } from "@/libs/resource-body";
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
    <div className={cn("relative aspect-[16/10] overflow-hidden rounded-2xl bg-surface-muted", className)}>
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

export function ResourceBody({ blocks, className }: { blocks: ResourceBlock[]; className?: string }) {
  return (
    <div className={cn("space-y-6 text-[15px] leading-7 text-foreground/90 sm:text-base sm:leading-8", className)}>
      {blocks.map((block, i) => {
        switch (block.type) {
          case "paragraph":
            return (
              <p key={i}>
                <InlineText text={block.text} />
              </p>
            );
          case "heading":
            return (
              <h2 key={i} className="pt-4 text-xl leading-tight font-semibold text-foreground sm:text-2xl">
                {block.text}
              </h2>
            );
          case "tip":
            return (
              <aside key={i} className="flex gap-3 rounded-2xl bg-success-soft px-4 py-4 sm:px-5">
                <Lightbulb className="mt-1 size-5 shrink-0 text-success" aria-hidden />
                <p className="min-w-0 text-[15px] leading-7">
                  <span className="sr-only">Tip: </span>
                  <InlineText text={block.text} />
                </p>
              </aside>
            );
          case "image":
            return (
              <figure key={i}>
                <BodyImage url={block.url} alt={block.caption ?? ""} />
                {block.caption && <figcaption className="mt-2 text-sm text-muted">{block.caption}</figcaption>}
              </figure>
            );
          case "list":
            return (
              <ul key={i} className="list-disc space-y-2 pl-6 marker:text-muted">
                {block.items.map((item, j) => (
                  <li key={j}>
                    <InlineText text={item} />
                  </li>
                ))}
              </ul>
            );
          case "steps":
            return (
              <ol key={i} className="relative space-y-8">
                {block.items.map((step, j) => (
                  <li key={j} className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-4">
                    {/* The rail joins the steps into one sequence. */}
                    {j < block.items.length - 1 && (
                      <span aria-hidden className="absolute top-10 bottom-[-1.5rem] left-[1.06rem] w-px bg-line" />
                    )}
                    <span
                      aria-hidden
                      className="relative grid size-9 place-items-center rounded-full bg-foreground text-sm font-semibold text-background tabular-nums"
                    >
                      {j + 1}
                    </span>
                    <div className="min-w-0 pt-1">
                      {step.title && <h3 className="text-base leading-snug font-semibold text-foreground">{step.title}</h3>}
                      {step.text && (
                        <p className={cn(step.title && "mt-1")}>
                          <InlineText text={step.text} />
                        </p>
                      )}
                      {step.imageUrl && <BodyImage url={step.imageUrl} alt={step.title} className="mt-4" />}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "qa":
            return (
              <div key={i} className="divide-y divide-line rounded-2xl border border-line">
                {block.items.map((qa, j) => (
                  <details key={j} className="group px-4 sm:px-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                      {qa.q}
                      <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <p className="pb-4 text-[15px] leading-7 text-muted">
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
