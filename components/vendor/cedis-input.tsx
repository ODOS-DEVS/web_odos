"use client";

import { useId, useState } from "react";
import { cn } from "@/libs/cn";
import { PESEWAS_SUPPORTED, editCedis, parseCedis } from "@/libs/price-input";

/**
 * A cedi amount field (UX-013, D20).
 *
 * It shows exactly what the seller typed ("1,500.50") and hands the form the
 * plain amount ("1500.5"), or "" while the text is not a clear amount — so a
 * form can never save "1,500" as 1.50. A refused keystroke is explained at
 * once; text that is not an amount is explained from the moment the seller
 * leaves the field, and the message stays until the amount is fixed.
 */
export function CedisInput({
  value,
  onChange,
  className,
  noticeClassName,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode"> & {
  /** The plain amount the form holds ("1500.5"), or "". */
  value: string;
  onChange: (value: string) => void;
  noticeClassName?: string;
}) {
  const [text, setText] = useState(value);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const [seen, setSeen] = useState(value);
  const noticeId = useId();

  const parsed = parseCedis(text);
  // The form changed the amount itself (prefill, reset after submit): show
  // it. Our own onChange round-trips here too, and matches the text already.
  if (value !== seen) {
    setSeen(value);
    if (value !== parsed.canonical) {
      setText(value);
      setRefusal(null);
      setLeft(false);
    }
  }

  const notice = refusal ?? (left ? parsed.problem : null);

  return (
    <>
      <input
        {...rest}
        className={cn(className, notice && "border-warning")}
        inputMode={PESEWAS_SUPPORTED ? "decimal" : "numeric"}
        value={text}
        aria-invalid={notice ? true : rest["aria-invalid"]}
        aria-describedby={cn(rest["aria-describedby"], notice && noticeId) || undefined}
        onChange={(e) => {
          const edit = editCedis(text, e.target.value);
          setRefusal(edit.notice);
          if (edit.value === text) return;
          setText(edit.value);
          const next = parseCedis(edit.value).canonical;
          if (next !== value) onChange(next);
        }}
        onBlur={(e) => {
          setRefusal(null);
          setLeft(true);
          rest.onBlur?.(e);
        }}
      />
      {notice && (
        <span id={noticeId} role="alert" className={cn("mt-1 block text-xs font-medium text-warning", noticeClassName)}>
          {notice}
        </span>
      )}
    </>
  );
}
