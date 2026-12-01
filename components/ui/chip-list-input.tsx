"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";

/**
 * A short list the applicant writes themselves — areas they cover, what they
 * are certified in.
 *
 * Free text rather than a dropdown because Ghana's trades are not uniformly
 * licensed and neighbourhoods are not uniformly named; a fixed list would
 * exclude most honest answers. Entries go to the API newline-separated, since
 * "Accra, Greater Accra" is one answer and splitting it on the comma would
 * make it two wrong ones.
 */
export function ChipListInput({
  id,
  label,
  hint,
  placeholder,
  values,
  onChange,
  max,
  maxLength = 120,
  required,
}: {
  id: string;
  label: string;
  hint?: string;
  placeholder: string;
  values: string[];
  onChange: (next: string[]) => void;
  max: number;
  maxLength?: number;
  required?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const full = values.length >= max;

  const add = () => {
    const cleaned = draft.trim().replace(/\s+/g, " ").slice(0, maxLength);
    // Silently ignoring a duplicate is kinder than an error for a typo the
    // list already shows.
    if (!cleaned || full || values.includes(cleaned)) {
      setDraft("");
      return;
    }
    onChange([...values, cleaned]);
    setDraft("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter adds the entry; it must not submit the application.
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add();
    } else if (event.key === "Backspace" && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {required ? " *" : ""}
      </label>
      {hint && <p className="mb-2 text-xs text-muted">{hint}</p>}

      {values.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {values.map((value) => (
            <li
              key={value}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface-muted py-1.5 pr-1.5 pl-3 text-sm"
            >
              <span className="max-w-60 truncate">{value}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((entry) => entry !== value))}
                aria-label={`Remove ${value}`}
                className="press grid size-6 place-items-center rounded-full hover:bg-surface"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          disabled={full}
          maxLength={maxLength}
          placeholder={full ? `That's the maximum of ${max}` : placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          // Losing a typed entry because someone tabbed away is the kind of
          // thing that gets blamed on the form, so commit it instead.
          onBlur={add}
          className={cn(inputClass, "flex-1")}
        />
        <button
          type="button"
          onClick={add}
          disabled={full || !draft.trim()}
          className="press grid size-11 shrink-0 place-items-center rounded-xl border border-line hover:border-foreground disabled:opacity-40"
          aria-label={`Add to ${label.toLowerCase()}`}
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {values.length} of {max} · press Enter after each one
      </p>
    </div>
  );
}
