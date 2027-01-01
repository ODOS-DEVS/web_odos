"use client";

import { useId, useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { inputClass } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/libs/cn";
import { useBusinessCategories } from "@/hooks/use-vendor-application";

/**
 * Which aisle the applicant's shop belongs in, from the real taxonomy.
 *
 * This form used to offer eight labels written into the bundle — "Electronics",
 * "Home & Living", "Fashion & Accessories" — and the catalogue carried none of
 * them. A vendor picked one, it was stored verbatim, and the shop ended up filed
 * under a heading no shopper could browse to. The list now comes from the
 * categories themselves, so the answer here and the aisle a shopper taps are the
 * same thing.
 *
 * Deliberately not free text, unlike the town field next to it: a typed category
 * fragments the taxonomy that drives every shopper's navigation, and "Fasion"
 * beside "Fashion" is permanent damage no vendor meant to do. Categories an
 * admin has switched off are still offered — a dormant aisle is exactly the one a
 * new shop might reopen, and approving them switches it back on.
 *
 * Searchable, because there are more than thirty and a phone-height scroll of
 * them is not a choice anyone makes carefully.
 */
export function BusinessCategorySelect({
  value,
  onChange,
  required = false,
}: {
  /** The chosen category's slug, or `null` before anything is picked. */
  value: string | null;
  onChange: (slug: string) => void;
  required?: boolean;
}) {
  const id = useId();
  const listId = `${id}-options`;
  const { data, isPending, isError } = useBusinessCategories();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const categories = useMemo(() => data ?? [], [data]);
  const chosen = categories.find((category) => category.slug === value) ?? null;

  if (isError) {
    return (
      <p className="rounded-xl border border-line bg-surface-muted p-4 text-sm text-muted">
        We couldn&apos;t load the list of categories. Reload the page and try again — your application
        is not submitted until you press the button at the bottom.
      </p>
    );
  }

  if (isPending) {
    return <div className={cn(inputClass, "animate-pulse bg-surface-muted")} aria-busy="true" />;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-required={required}
          aria-label={chosen ? `Business category: ${chosen.title}` : "Business category"}
          className={cn(inputClass, "flex items-center justify-between gap-3 text-left")}
        >
          <span className={cn("truncate", !chosen && "text-muted/70")}>
            {chosen ? chosen.title : "Choose the category your products belong to"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)]">
        <Command>
          <CommandInput
            placeholder="Search categories — hair, phones, baby…"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList id={listId}>
            <CommandEmpty>
              Nothing matches that. Try a broader word, or clear the search to browse.
            </CommandEmpty>
            <CommandGroup>
              {categories.map((category) => (
                <CommandItem
                  key={category.slug}
                  // Searched on the subtitle as well, so someone looking for
                  // "phones" finds "Electronics" without knowing our wording.
                  value={`${category.title} ${category.subtitle}`}
                  onSelect={() => {
                    onChange(category.slug);
                    setQuery("");
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn("mr-2 size-4 shrink-0", value === category.slug ? "opacity-100" : "opacity-0")}
                    aria-hidden
                  />
                  <span className="truncate">{category.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
