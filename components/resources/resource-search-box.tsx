"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/libs/cn";
import { searchHref } from "@/libs/resource-format";

/**
 * The hub's search. On the hub it navigates to results; on the results page
 * it hands the query back through `onSearch` so the page can update in place.
 */
export function ResourceSearchBox({
  defaultValue = "",
  onSearch,
  autoFocus,
  className,
  size = "lg",
}: {
  defaultValue?: string;
  onSearch?: (q: string) => void;
  autoFocus?: boolean;
  className?: string;
  size?: "md" | "lg";
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        if (onSearch) onSearch(q);
        else router.push(searchHref({ q }));
      }}
      className={cn("relative", className)}
    >
      <label htmlFor="resource-search" className="sr-only">
        Search resources
      </label>
      <Search
        className={cn("pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted", size === "lg" ? "size-5" : "size-4")}
        aria-hidden
      />
      <input
        id="resource-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus={autoFocus}
        maxLength={120}
        enterKeyHint="search"
        placeholder="Search videos, guides and features"
        className={cn(
          "w-full rounded-full border border-line bg-surface pr-28 text-base shadow-sm transition-colors placeholder:text-muted/80 hover:border-foreground/40 focus:border-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden",
          size === "lg" ? "h-14 pl-12" : "h-12 pl-11",
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue("");
            onSearch?.("");
          }}
          aria-label="Clear search"
          className="absolute top-1/2 right-[5.5rem] grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
      <button
        type="submit"
        className={cn(
          "press absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:opacity-85",
          size === "lg" ? "h-11" : "h-9",
        )}
      >
        Search
      </button>
    </form>
  );
}
