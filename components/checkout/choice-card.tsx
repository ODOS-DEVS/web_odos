import type { ReactNode } from "react";
import { cn } from "@/libs/cn";

/** Native radio wrapped in a selectable card; keyboard and screen-reader friendly by default. */
export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  trailing,
  disabled = false,
  className,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors has-checked:border-foreground has-checked:bg-surface-muted/50 has-checked:ring-1 has-checked:ring-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground",
        disabled ? "bg-surface-muted/50" : "cursor-pointer hover:border-foreground/40",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-0.5 size-4 shrink-0 accent-(--accent)"
      />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-medium", disabled && "text-muted")}>{title}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-5 text-muted">{description}</span>}
      </span>
      {trailing && <span className="shrink-0 text-sm font-medium tabular-nums">{trailing}</span>}
    </label>
  );
}
