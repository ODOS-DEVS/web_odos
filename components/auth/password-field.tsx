"use client";

import { useId, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/libs/cn";
import { PASSWORD_MAX, assessPassword, type PasswordVerdict } from "@/libs/password";

const BAR_TONE = ["bg-danger", "bg-danger", "bg-warning", "bg-accent", "bg-success"] as const;

/**
 * A password box that tells the truth as you type.
 *
 * The meter is advisory and the rules are not: `verdict.acceptable` is what
 * gates submission, and it only ever fails for reasons the hint explains. A
 * meter that blocks on a vague "weak" leaves people guessing at a rule nobody
 * stated.
 */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete = "new-password",
  context,
  showMeter = true,
  matchAgainst,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  context?: { email?: string; name?: string };
  showMeter?: boolean;
  /** When given, this field is a confirmation and reports whether the two agree. */
  matchAgainst?: string;
}) {
  const [visible, setVisible] = useState(false);
  const describedBy = useId();

  const verdict: PasswordVerdict | null = showMeter ? assessPassword(value, context ?? {}) : null;
  const matches = matchAgainst !== undefined && value.length > 0 && value === matchAgainst;
  const mismatched = matchAgainst !== undefined && value.length > 0 && value !== matchAgainst;

  // Computed once and used for BOTH the accessibility signal and the visual one.
  //
  // These had drifted apart: `aria-invalid` carried this expression while the class list did
  // not, so a screen reader announced the field as invalid while a sighted user saw an
  // ordinary field. The only cue was the hint text below it — and because `:focus-visible`
  // paints a 2px ring in the brand accent (#c23d0e, a burnt orange that reads as an error),
  // a focused VALID field looked more alarming than an actually invalid one.
  const invalid = mismatched || (verdict ? value.length > 0 && !verdict.acceptable : false);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          maxLength={PASSWORD_MAX}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          // `border-danger` is the convention `components/ui/field.tsx` already uses for the
          // same state; this reuses it rather than inventing a second error style.
          className={cn(inputClass, "pr-12", invalid && "border-danger focus:border-danger")}
        />
        <button
          type="button"
          onClick={() => setVisible((previous) => !previous)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="press absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
        >
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>

      <div id={describedBy} aria-live="polite" className="mt-2 min-h-5">
        {verdict && value.length > 0 && (
          <>
            <div className="flex gap-1" aria-hidden>
              {[0, 1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    index < verdict.score ? BAR_TONE[verdict.score] : "bg-line",
                  )}
                />
              ))}
            </div>
            <p className={cn("mt-1.5 text-xs", verdict.acceptable ? "text-muted" : "text-danger")}>
              <span className="font-medium">{verdict.label}</span>
              {verdict.hint ? ` — ${verdict.hint}` : ""}
            </p>
          </>
        )}

        {matches && (
          <p className="flex items-center gap-1.5 text-xs text-success">
            <Check className="size-3.5" aria-hidden />
            Both passwords match
          </p>
        )}
        {mismatched && (
          <p className="flex items-center gap-1.5 text-xs text-danger">
            <X className="size-3.5" aria-hidden />
            These don&apos;t match yet
          </p>
        )}
      </div>
    </div>
  );
}
