"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/libs/cn";
import { searchHref } from "@/libs/resource-format";

/** Whether a key press happened while typing somewhere, so "/" belongs to that field. */
function typingIn(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * The Resources search field. On the hub it navigates to results; on the
 * results page it hands the query back through `onSearch` so the page updates
 * in place. "/" focuses it from anywhere on the page.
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
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || typingIn(e.target)) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
      <label htmlFor={id} className="sr-only">
        Search resources
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        ref={input}
        id={id}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") input.current?.blur();
        }}
        autoFocus={autoFocus}
        maxLength={120}
        enterKeyHint="search"
        placeholder="Search guides, tips and answers"
        aria-keyshortcuts="/"
        className={cn(
          "w-full rounded-lg border border-line bg-surface pr-20 pl-10 text-base transition-colors sm:text-[15px] placeholder:text-muted hover:border-foreground/30 focus:border-foreground/60 focus:ring-2 focus:ring-foreground/10 focus:outline-none [&::-webkit-search-cancel-button]:hidden",
          size === "lg" ? "h-12" : "h-11",
        )}
      />
      <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
        {value ? (
          <button
            type="button"
            onClick={() => {
              setValue("");
              onSearch?.("");
              input.current?.focus();
            }}
            aria-label="Clear search"
            className="grid size-10 place-items-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground sm:size-8"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : (
          <kbd
            aria-hidden
            className="hidden h-6 min-w-6 place-items-center rounded-md border border-line px-1.5 font-sans text-xs text-muted pointer-fine:grid"
          >
            /
          </kbd>
        )}
        <button type="submit" className="sr-only">
          Search
        </button>
      </div>
    </form>
  );
}
