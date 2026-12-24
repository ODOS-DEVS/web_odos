import { cn } from "@/libs/cn";
import { codeDigits, spokenCode } from "@/libs/delivery-status";

/**
 * A 4-digit handover code, large enough to read out across a counter or a doorstep.
 *
 * Each digit sits in its own box so "4719" can't be misread as "47 19". Screen readers get the
 * digits one at a time ("Drop-off code: 4, 7, 1, 9") instead of "four thousand seven hundred…".
 */
export function HandoverCode({
  label,
  code,
  instruction,
  className,
}: {
  /** "Your drop-off code", "Pickup code". */
  label: string;
  code: string;
  /** The one line telling the holder when to give it. */
  instruction: string;
  className?: string;
}) {
  const digits = codeDigits(code);
  if (!digits) return null;
  return (
    <div className={cn("min-w-0 rounded-lg border border-line bg-surface p-3.5 sm:p-4", className)}>
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <div
        role="img"
        aria-label={spokenCode(label, code)}
        className="mt-2 grid w-full max-w-[18rem] gap-2"
        style={{ gridTemplateColumns: `repeat(${digits.length}, minmax(0, 1fr))` }}
      >
        {digits.map((digit, index) => (
          <span
            key={index}
            className="flex h-14 min-w-0 items-center justify-center rounded-md bg-surface-muted text-[32px] leading-none font-semibold tabular-nums sm:h-16 sm:text-[36px]"
          >
            {digit}
          </span>
        ))}
      </div>
      <p className="mt-2.5 text-sm text-foreground">{instruction}</p>
    </div>
  );
}
