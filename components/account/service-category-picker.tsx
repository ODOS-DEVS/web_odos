"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import { useServiceCategories } from "@/hooks/use-services";

/**
 * Which trades the applicant works in, from the real taxonomy.
 *
 * Never free text. These slugs decide where the provider is listed and which
 * review queue they land in, and the API validates them against
 * `service_categories` — a trade typed by hand would be a business nobody can
 * find. The first choice is the primary one, which is also what stands in for
 * the product category a service business is never asked for.
 *
 * Searchable because there are around seventy of them and scrolling a wall of
 * pills on a phone is not a choice anyone makes carefully.
 */
export function ServiceCategoryPicker({
  selected,
  onChange,
  max,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
  max: number;
}) {
  const { data, isPending, isError } = useServiceCategories();
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const all = data ?? [];
    const parents = all.filter((category) => !category.parentId);
    const term = query.trim().toLowerCase();

    return parents
      .map((parent) => ({
        parent,
        children: all.filter(
          (child) =>
            child.parentId === parent.id &&
            (!term ||
              child.title.toLowerCase().includes(term) ||
              parent.title.toLowerCase().includes(term)),
        ),
      }))
      .filter((group) => group.children.length > 0);
  }, [data, query]);

  const toggle = (slug: string) => {
    if (selected.includes(slug)) {
      onChange(selected.filter((value) => value !== slug));
    } else if (selected.length < max) {
      onChange([...selected, slug]);
    }
  };

  if (isError) {
    return (
      <p className="rounded-xl border border-line bg-surface-muted p-4 text-sm text-muted">
        We couldn&apos;t load the list of trades. Reload the page and try again — your application is
        not submitted until you press the button at the bottom.
      </p>
    );
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search trades — plumbing, catering, tutoring…"
          aria-label="Search service categories"
          className={cn(inputClass, "pl-10")}
        />
      </div>

      <p className="mt-2 text-xs text-muted" aria-live="polite">
        {selected.length} of {max} chosen
        {selected.length > 0 && ". The first one is your main trade."}
      </p>

      {isPending ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-9 animate-pulse rounded-xl bg-surface-muted" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        /* Two different nothings. A search that matched nothing is the
           applicant's to fix; a catalogue with no categories in it is ours, and
           telling somebody to "clear the search" when they never typed one
           sends them hunting for a mistake they did not make. */
        <p className="mt-3 text-sm text-muted">
          {query.trim()
            ? `Nothing matches “${query.trim()}”. Try a broader word, or clear the search to browse.`
            : "There are no service categories on ODOS yet, so this part cannot be completed. Apply to sell products for now, and talk to support if services are all you offer."}
        </p>
      ) : (
        <div className="mt-3 max-h-80 space-y-4 overflow-y-auto overscroll-contain rounded-xl border border-line p-3">
          {groups.map(({ parent, children }) => (
            <div key={parent.id}>
              <p className="text-[13px] font-medium text-muted">{parent.title}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {children.map((child) => {
                  const isSelected = selected.includes(child.slug);
                  // Greying out the rest at the cap explains the limit better
                  // than letting someone tap and have nothing happen.
                  const blocked = !isSelected && selected.length >= max;
                  return (
                    <button
                      key={child.id}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={blocked}
                      onClick={() => toggle(child.slug)}
                      className={cn(
                        "press flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm pointer-coarse:min-h-11",
                        isSelected
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-line bg-surface hover:border-foreground",
                        blocked && "opacity-40",
                      )}
                    >
                      {isSelected && <Check className="size-3.5 shrink-0" aria-hidden />}
                      {child.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
