import type { CartLine } from "@/types/cart";

/** What the shopper should know about a line before paying: sold out, or a new price or quantity. */
export function LineNote({ line, note, named = false }: { line: CartLine; note?: string; named?: boolean }) {
  const text = line.stock <= 0 ? "Sold out. Remove it to check out." : note;
  if (!text) return null;
  return (
    <p role="status" className="mt-1 text-[13px] text-warning">
      {named && <span className="font-medium">{line.name}: </span>}
      {text}
    </p>
  );
}
