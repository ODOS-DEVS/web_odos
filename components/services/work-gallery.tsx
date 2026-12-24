"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Images, MapPin, SplitSquareHorizontal, X } from "lucide-react";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import type { GalleryItem } from "@/libs/work-gallery";
import { BeforeAfter } from "./before-after";

export { buildGalleryItems } from "@/libs/work-gallery";

const SHOWN_AT_FIRST = 7;
/** Revealed per step as the reader scrolls: two full rows of the four-column mosaic. */
const REVEAL_STEP = 8;

function yearOf(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

/** The gallery: a mosaic of past work, each card opening the full story. */
export function WorkGallery({ items, providerName }: { items: GalleryItem[]; providerName: string }) {
  const [tag, setTag] = useState<string | null>(null);
  const [count, setCount] = useState(SHOWN_AT_FIRST);
  const [openId, setOpenId] = useState<string | null>(null);

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) for (const t of item.project?.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 8);
  }, [items]);

  // The job that leads: the first with a before-and-after pair, shown large
  // on the page itself rather than behind a click.
  const spotlight = useMemo(
    () => items.find((item) => item.project && item.frames[0]?.type === "compare") ?? null,
    [items],
  );

  const filtered = useMemo(
    () =>
      tag
        ? items.filter((item) => item.project?.tags.includes(tag))
        : items.filter((item) => item.id !== spotlight?.id),
    [items, tag, spotlight],
  );
  // More pieces appear on their own as the reader scrolls past the mosaic.
  const shown = filtered.slice(0, count);
  const revealMore = useCallback(() => setCount((current) => current + REVEAL_STEP), []);

  // A project can be linked to: `?work=<id>` opens it on arrival.
  useEffect(() => {
    // Deferred a tick: the page is server-rendered, so the URL can only be
    // read after hydration, and opening it there must not block the paint.
    const wanted = new URLSearchParams(window.location.search).get("work");
    if (!wanted || !items.some((item) => item.id === wanted)) return;
    const timer = window.setTimeout(() => setOpenId(wanted), 0);
    return () => window.clearTimeout(timer);
  }, [items]);

  const open = useCallback((id: string | null) => {
    setOpenId(id);
    const url = new URL(window.location.href);
    if (id && !id.startsWith("photo-")) url.searchParams.set("work", id);
    else url.searchParams.delete("work");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  if (items.length === 0) return null;

  const projectCount = items.filter((item) => item.project).length;
  const openIndex = openId ? filtered.findIndex((item) => item.id === openId) : -1;
  const spotlightFrame = spotlight?.frames[0]?.type === "compare" ? spotlight.frames[0] : null;
  const spotlightProject = spotlight?.project ?? null;
  const openItem = openIndex >= 0 ? filtered[openIndex] : (items.find((item) => item.id === openId) ?? null);

  return (
    <section id="work" aria-labelledby="gallery-heading" className="scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="gallery-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
            Gallery
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            {projectCount > 0
              ? `${projectCount} finished ${projectCount === 1 ? "job" : "jobs"} by ${providerName}. Open one to see the whole story.`
              : `Photographs from ${providerName}.`}
          </p>
        </div>
        {tags.length > 1 && (
          <div className="no-scrollbar -mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1" role="group" aria-label="Filter the gallery">
            {[null, ...tags].map((value) => (
              <button
                key={value ?? "all"}
                type="button"
                onClick={() => {
                  setTag(value);
                  setCount(SHOWN_AT_FIRST);
                }}
                aria-pressed={tag === value}
                className={cn(
                  "press shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium",
                  tag === value
                    ? "border-foreground bg-foreground text-background"
                    : "border-line bg-surface text-muted hover:text-foreground",
                )}
              >
                {value ?? "All work"}
              </button>
            ))}
          </div>
        )}
      </div>

      {spotlight && spotlightFrame && spotlightProject && !tag && (
        <div className="mt-7 grid grid-cols-1 overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-[1.65fr_1fr]">
          <BeforeAfter
            before={spotlightFrame.before}
            after={spotlightFrame.after}
            name={spotlight.title}
            intro
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="aspect-[4/3] w-full sm:aspect-[16/10] lg:aspect-auto lg:min-h-[30rem]"
          />
          <div className="flex flex-col p-6 sm:p-8">
            <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              <SplitSquareHorizontal className="size-3.5" aria-hidden />
              Drag to see the difference
            </p>
            <h3 className="mt-4 text-2xl font-bold leading-tight tracking-tight text-balance sm:text-3xl">
              {spotlight.title}
            </h3>
            {spotlightProject.summary && (
              <p className="mt-3 text-[0.95rem] leading-7 text-muted">{spotlightProject.summary}</p>
            )}
            <dl className="mt-5 space-y-2.5 text-sm">
              {spotlightProject.location && (
                <div className="flex items-center gap-2.5">
                  <MapPin className="size-4 text-accent" aria-hidden />
                  <dt className="sr-only">Where</dt>
                  <dd>{spotlightProject.location}</dd>
                </div>
              )}
              {spotlightProject.durationLabel && (
                <div className="flex items-center gap-2.5">
                  <Clock className="size-4 text-accent" aria-hidden />
                  <dt className="sr-only">How long it took</dt>
                  <dd>{spotlightProject.durationLabel}</dd>
                </div>
              )}
              {spotlightProject.completedOn && (
                <div className="flex items-center gap-2.5">
                  <CalendarDays className="size-4 text-accent" aria-hidden />
                  <dt className="sr-only">Finished</dt>
                  <dd>Finished {yearOf(spotlightProject.completedOn)}</dd>
                </div>
              )}
            </dl>
            {spotlightProject.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Tags">
                {spotlightProject.tags.map((t) => (
                  <li key={t} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">
                    {t}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-auto pt-7">
              <button
                type="button"
                onClick={() => open(spotlight.id)}
                aria-haspopup="dialog"
                className="press inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <Images className="size-4" aria-hidden />
                See the whole job
                <span className="text-background/60 tabular-nums">{spotlight.frames.length}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {spotlight && !tag && filtered.length > 0 && (
        <h3 className="mt-12 text-lg font-semibold tracking-tight">More work</h3>
      )}

      <ul
        className={cn(
          "mt-6 grid gap-2.5 md:gap-3",
          // A few pieces get room to breathe; many become a mosaic.
          shown.length === 1
            ? "max-w-2xl auto-rows-[15rem] grid-cols-1 sm:auto-rows-[20rem]"
            : shown.length === 2
              ? "auto-rows-[12rem] grid-cols-2 sm:auto-rows-[17rem] lg:auto-rows-[20rem]"
              : "auto-rows-[9.5rem] grid-cols-2 sm:auto-rows-[12rem] md:grid-cols-4",
        )}
      >
        {shown.map((item, index) => {
          const compare = item.frames.some((f) => f.type === "compare");
          const lead = index === 0 && shown.length >= 3;
          const when = yearOf(item.project?.completedOn ?? null);
          const meta = [item.project?.location, when].filter(Boolean).join(", ");
          return (
            <li key={item.id} className={cn(lead && "col-span-2 row-span-2")}>
              <button
                type="button"
                onClick={() => open(item.id)}
                aria-haspopup="dialog"
                aria-label={`Open ${item.title}`}
                className="group relative block size-full overflow-hidden rounded-2xl bg-surface-muted text-left outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Media
                  src={item.coverUrl}
                  name={item.title}
                  sizes={lead ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                  className="absolute inset-0"
                  imgClassName="transition-transform duration-500 ease-[var(--ease-snap)] group-hover:scale-[1.04] motion-reduce:transition-none"
                />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                {(compare || item.frames.length > 1) && (
                  <span className="absolute top-2.5 left-2.5 flex gap-1.5">
                    {compare && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[0.7rem] font-semibold text-neutral-900">
                        <SplitSquareHorizontal className="size-3" aria-hidden />
                        Before & after
                      </span>
                    )}
                    {item.frames.length > 1 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[0.7rem] font-medium text-white backdrop-blur-sm">
                        <Images className="size-3" aria-hidden />
                        {item.frames.length}
                      </span>
                    )}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-4">
                  <span className={cn("block font-semibold leading-snug", lead ? "text-lg sm:text-xl" : "line-clamp-2 text-sm")}>
                    {item.title}
                  </span>
                  {meta && <span className="mt-0.5 block truncate text-xs text-white/80">{meta}</span>}
                  {lead && item.project?.summary && (
                    <span className="mt-1.5 line-clamp-2 hidden max-w-md text-sm text-white/85 sm:block">
                      {item.project.summary}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <InfiniteSentinel
        hasMore={shown.length < filtered.length}
        loading={false}
        onLoadMore={revealMore}
        rootMargin="400px 0px"
        className="min-h-0 py-0"
      />

      {openItem && (
        <ProjectViewer
          key={openItem.id}
          item={openItem}
          onClose={() => open(null)}
          onPrevious={openIndex > 0 ? () => open(filtered[openIndex - 1].id) : null}
          onNext={openIndex >= 0 && openIndex < filtered.length - 1 ? () => open(filtered[openIndex + 1].id) : null}
          position={openIndex >= 0 ? `${openIndex + 1} of ${filtered.length}` : null}
        />
      )}
    </section>
  );
}

/** The whole job: its photographs on a dark stage, its story beside them. */
function ProjectViewer({
  item,
  onClose,
  onPrevious,
  onNext,
  position,
}: {
  item: GalleryItem;
  onClose: () => void;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  position: string | null;
}) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  useScrollLockedEscape(true, onClose, dialog);

  const frames = item.frames;
  const frame = frames[Math.min(index, frames.length - 1)];
  const project = item.project;

  // Left and right step through photographs, then on to the next project.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "INPUT") return; // the comparison slider owns its arrows
      if (event.key === "ArrowRight") {
        if (index < frames.length - 1) setIndex(index + 1);
        else onNext?.();
      } else if (event.key === "ArrowLeft") {
        if (index > 0) setIndex(index - 1);
        else onPrevious?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, frames.length, onNext, onPrevious]);

  const facts = [
    project?.location && { icon: MapPin, label: "Where", value: project.location },
    project?.completedOn && { icon: CalendarDays, label: "Finished", value: yearOf(project.completedOn) },
    project?.durationLabel && { icon: Clock, label: "Took", value: project.durationLabel },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; value: string }[];

  return createPortal(
    <div className="fixed inset-0 z-50 flex bg-neutral-950" role="presentation" onClick={onClose}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-viewer-title"
        className="flex size-full flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Stage */}
        <div className="relative flex shrink-0 flex-col lg:min-h-0 lg:flex-1 lg:shrink">
          <div className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-white/80 lg:px-6 lg:pt-3">
            <span className="text-sm tabular-nums">
              {frames.length > 1 ? `Photo ${index + 1} of ${frames.length}` : "\u00a0"}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="press grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none lg:hidden"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div className="relative h-[52vh] px-4 lg:h-auto lg:min-h-0 lg:flex-1 lg:px-16">
            {frame.type === "compare" ? (
              <BeforeAfter
                key={`${frame.before}|${frame.after}`}
                before={frame.before}
                after={frame.after}
                name={item.title}
                fit="contain"
                className="size-full rounded-xl"
              />
            ) : (
              <Media
                key={frame.url}
                src={frame.url}
                name={item.title}
                alt={frame.caption ?? item.title}
                sizes="(min-width: 1024px) 65vw, 100vw"
                className="size-full rounded-xl bg-transparent"
                imgClassName="object-contain"
              />
            )}
            {frames.length > 1 && (
              <>
                <StageArrow side="left" disabled={index === 0} onClick={() => setIndex(index - 1)} />
                <StageArrow side="right" disabled={index === frames.length - 1} onClick={() => setIndex(index + 1)} />
              </>
            )}
          </div>

          <p className="min-h-9 px-4 pt-2 text-center text-sm text-white/75 lg:px-16">
            {frame.caption ?? (frame.type === "compare" ? "Drag the handle to compare." : "")}
          </p>

          {frames.length > 1 && (
            <div className="no-scrollbar flex justify-start gap-2 overflow-x-auto px-4 pb-4 sm:justify-center lg:px-16" role="group" aria-label="Photographs in this project">
              {frames.map((f, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show photo ${i + 1}${f.type === "compare" ? ", before and after" : ""}`}
                  aria-current={i === index}
                  className={cn(
                    "relative size-14 shrink-0 overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white",
                    i === index ? "ring-2 ring-white" : "opacity-55 hover:opacity-100",
                  )}
                >
                  <Media src={f.type === "compare" ? f.after : f.url} name={item.title} sizes="56px" className="absolute inset-0" />
                  {f.type === "compare" && (
                    <SplitSquareHorizontal className="absolute right-1 bottom-1 size-3.5 text-white drop-shadow" aria-hidden />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Story */}
        <aside className="shrink-0 border-t border-line bg-surface text-foreground lg:w-[24rem] lg:overflow-y-auto lg:border-t-0 lg:border-l">
          <div className="sticky top-0 z-10 hidden items-center justify-end gap-2 bg-surface/95 px-5 pt-4 backdrop-blur lg:flex">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="press grid size-9 place-items-center rounded-full border border-line hover:bg-surface-muted"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <div className="px-5 pt-4 pb-6 lg:pt-2">
            <h2 id="project-viewer-title" className="text-xl font-bold leading-tight tracking-tight">
              {item.title}
            </h2>
            {project?.summary && <p className="mt-2 text-sm leading-6 text-muted">{project.summary}</p>}

            {facts.length > 0 && (
              <dl className="mt-5 grid grid-cols-1 gap-3 rounded-2xl bg-surface-muted p-4 text-sm sm:grid-cols-3 lg:grid-cols-1">
                {facts.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-start gap-2.5">
                    <Icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">{label}</dt>
                      <dd className="font-medium">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            )}

            {project?.description && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold">About the job</h3>
                <p className="mt-1.5 text-sm leading-7 whitespace-pre-line text-muted">{project.description}</p>
              </div>
            )}

            {project && project.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Tags">
                {project.tags.map((t) => (
                  <li key={t} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">
                    {t}
                  </li>
                ))}
              </ul>
            )}

            {!project && <p className="mt-2 text-sm text-muted">A photograph from this listing.</p>}

            {(onPrevious || onNext) && (
              <div className="mt-8 flex items-center justify-between gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => onPrevious?.()}
                  disabled={!onPrevious}
                  className="press inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium hover:bg-surface-muted disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden />
                  Previous
                </button>
                {position && <span className="text-xs text-muted tabular-nums">{position}</span>}
                <button
                  type="button"
                  onClick={() => onNext?.()}
                  disabled={!onNext}
                  className="press inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium hover:bg-surface-muted disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>,
    document.body,
  );
}

function StageArrow({ side, disabled, onClick }: { side: "left" | "right"; disabled: boolean; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      className={cn(
        "press absolute top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-neutral-900 shadow-lg focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:pointer-events-none disabled:opacity-0",
        side === "left" ? "left-2 lg:left-4" : "right-2 lg:right-4",
      )}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
