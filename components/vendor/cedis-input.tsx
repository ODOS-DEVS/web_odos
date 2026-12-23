"use client";

import { useId, useState } from "react";
import { cn } from "@/libs/cn";
import { PESEWAS_SUPPORTED, editCedis } from "@/libs/price-input";

/**
 * A cedi amount field that refuses a keystroke it can't take and says why,
 * instead of stripping characters and turning 150.50 into 15050 (UX-013).
 */
export function CedisInput({
  value,
  onChange,
  className,
  noticeClassName,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode"> & {
  value: string;
  onChange: (value: string) => void;
  noticeClassName?: string;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const noticeId = useId();
  return (
    <>
      <input
        {...rest}
        className={cn(className, notice && "border-warning")}
        inputMode={PESEWAS_SUPPORTED ? "decimal" : "numeric"}
        value={value}
        aria-describedby={cn(rest["aria-describedby"], notice && noticeId) || undefined}
        onChange={(e) => {
          const edit = editCedis(value, e.target.value);
          setNotice(edit.notice);
          if (edit.value !== value) onChange(edit.value);
        }}
        onBlur={(e) => {
          setNotice(null);
          rest.onBlur?.(e);
        }}
      />
      {notice && (
        <span id={noticeId} role="status" className={cn("mt-1 block text-xs font-medium text-warning", noticeClassName)}>
          {notice}
        </span>
      )}
    </>
  );
}
