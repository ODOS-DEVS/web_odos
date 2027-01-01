/**
 * Resource body text, made safe to render.
 *
 * Bodies are a list of typed blocks whose text may carry three bits of inline
 * markup: **bold**, _italic_ and [links](href). This turns that text into
 * tokens React renders as elements -- there is no HTML anywhere in the path,
 * so nothing an editor types can become markup.
 *
 * Links are the one thing that leaves the page, so `safeHref` decides which of
 * them survive: https URLs and site-relative paths. Anything else (javascript:,
 * data:, http:, protocol-relative `//host`) is rendered as its label alone.
 */

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "link"; text: string; href: string; external: boolean };

/** `href` if it is https or a site-relative path, otherwise null. */
export function safeHref(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const href = raw.trim();
  if (!href) return null;
  // Control characters and whitespace inside a URL are how scheme filters get
  // bypassed (`java\tscript:`); a real link never needs them.
  if (/[\u0000-\u001f\u007f\s\\]/.test(href)) return null;
  if (href.startsWith("/")) {
    return href.startsWith("//") ? null : href;
  }
  try {
    const url = new URL(href);
    return url.protocol === "https:" && url.hostname ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Whether a safe href leaves the site. */
export function isExternalHref(href: string): boolean {
  return !href.startsWith("/");
}

const PATTERN = /\*\*([^*\n]+?)\*\*|(?<![\w])_([^_\n]+?)_(?![\w])|\[([^\]\n]+?)\]\(([^)\s]+?)\)/g;

/** Splits text into plain, bold, italic and link tokens. Never throws. */
export function parseInline(text: string | null | undefined): InlineToken[] {
  if (!text) return [];
  const tokens: InlineToken[] = [];
  let last = 0;
  const push = (token: InlineToken) => {
    const prev = tokens[tokens.length - 1];
    if (token.type === "text" && prev?.type === "text") prev.text += token.text;
    else tokens.push(token);
  };
  for (const match of text.matchAll(PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) push({ type: "text", text: text.slice(last, index) });
    if (match[1] !== undefined) push({ type: "bold", text: match[1] });
    else if (match[2] !== undefined) push({ type: "italic", text: match[2] });
    else {
      const label = match[3];
      const href = safeHref(match[4]);
      push(href ? { type: "link", text: label, href, external: isExternalHref(href) } : { type: "text", text: label });
    }
    last = index + match[0].length;
  }
  if (last < text.length) push({ type: "text", text: text.slice(last) });
  return tokens;
}

/** The text with markup removed, for descriptions, search snippets and JSON-LD. */
export function plainText(text: string | null | undefined): string {
  return parseInline(text)
    .map((token) => token.text)
    .join("");
}

/* ---------- On this page ---------- */

export type TocEntry = { id: string; text: string; block: number };

/** A stable anchor for a heading: its words, lowercased and hyphenated. */
export function headingId(text: string, block: number): string {
  const slug = plainText(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug ? `${slug}-${block}` : `section-${block}`;
}

/**
 * The table of contents for a body: its headings, plus the step lists and
 * question lists that are not already introduced by a heading (they are the
 * parts people jump to).
 */
export function tableOfContents(blocks: { type: string; text?: string }[]): TocEntry[] {
  const out: TocEntry[] = [];
  blocks.forEach((b, i) => {
    const prev = blocks[i - 1];
    const introduced = prev?.type === "heading";
    if (b.type === "heading" && b.text?.trim()) out.push({ id: headingId(b.text, i), text: plainText(b.text), block: i });
    else if (b.type === "steps" && !introduced) out.push({ id: `steps-${i}`, text: "Step by step", block: i });
    else if (b.type === "qa" && !introduced) out.push({ id: `questions-${i}`, text: "Questions and answers", block: i });
  });
  return out;
}
