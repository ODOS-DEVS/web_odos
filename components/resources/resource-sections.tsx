import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/libs/cn";
import { searchHref } from "@/libs/resource-format";
import type { ResourceSection, ResourceSummary } from "@/types/resources";
import { ResourceCard, ResourceFeature, ResourceRow } from "./resource-card";

/** Where "See all" goes for a section, when the section has a natural "all". */
export function sectionHref(section: ResourceSection): string | null {
  const first = section.resources[0];
  switch (section.kind) {
    case "latest":
      return searchHref({ sort: "newest" });
    case "popular":
      return searchHref({ sort: "popular" });
    case "kind":
      return first && section.resources.every((r) => r.kind === first.kind) ? searchHref({ kind: first.kind }) : null;
    case "category": {
      const slug = first?.category?.slug;
      return slug && section.resources.every((r) => r.category?.slug === slug) ? searchHref({ category: slug }) : null;
    }
    default:
      return null;
  }
}

function SectionHeader({ section, id }: { section: ResourceSection; id: string }) {
  const href = sectionHref(section);
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 id={id} className="text-xl leading-tight font-semibold sm:text-2xl">
          {section.title}
        </h2>
        {section.subtitle && <p className="mt-1 max-w-xl text-sm text-muted sm:text-base">{section.subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1 py-2 text-sm font-medium hover:text-accent">
          See all
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Lead story large, the rest as a list beside it. */
function FeaturedLayout({ resources }: { resources: ResourceSummary[] }) {
  const [lead, ...rest] = resources;
  if (!rest.length) {
    return (
      <div className="lg:max-w-[62%]">
        <ResourceFeature resource={lead} />
      </div>
    );
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-10">
      <ResourceFeature resource={lead} />
      <ul className="grid content-start gap-2">
        {rest.slice(0, 5).map((r) => (
          <li key={r.id}>
            <ResourceRow resource={r} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A swipeable row on phones, a grid from tablet up. */
export function CollectionLayout({ resources }: { resources: ResourceSummary[] }) {
  return (
    <ul
      className={cn(
        "-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 md:grid-cols-3 xl:grid-cols-4",
      )}
    >
      {resources.slice(0, 8).map((r) => (
        <li key={r.id} className="w-[78%] shrink-0 snap-start min-[480px]:w-[46%] sm:w-auto">
          <ResourceCard resource={r} />
        </li>
      ))}
    </ul>
  );
}

/** Dense list for "latest" and "popular": these are scanned, not browsed. */
function ListLayout({ resources, numbered }: { resources: ResourceSummary[]; numbered?: boolean }) {
  const Tag = numbered ? "ol" : "ul";
  return (
    <Tag className="grid gap-x-8 gap-y-1 md:grid-cols-2 xl:grid-cols-3">
      {resources.slice(0, 9).map((r, i) => (
        <li key={r.id} className="flex min-w-0 items-start gap-2">
          {/* Popular is a ranking, so its order is information worth showing. */}
          {numbered && (
            <span className="mt-4 w-5 shrink-0 text-right text-sm font-semibold text-muted tabular-nums" aria-hidden>
              {i + 1}
            </span>
          )}
          <ResourceRow resource={r} className="min-w-0 flex-1" />
        </li>
      ))}
    </Tag>
  );
}

export function ResourceSectionView({ section }: { section: ResourceSection }) {
  const id = `section-${section.id}`;
  return (
    <section aria-labelledby={id} className="scroll-mt-28">
      <SectionHeader section={section} id={id} />
      {section.kind === "featured" ? (
        <FeaturedLayout resources={section.resources} />
      ) : section.kind === "latest" || section.kind === "popular" ? (
        <ListLayout resources={section.resources} numbered={section.kind === "popular"} />
      ) : (
        <CollectionLayout resources={section.resources} />
      )}
    </section>
  );
}
