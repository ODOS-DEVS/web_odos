import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Media } from "@/components/ui/media";
import { catalogService } from "@/services/catalog.service";
import { isOwnedImage } from "@/libs/image-host";

/** Used only when the catalogue can't be reached. */
const fallbackMosaic = [
  { src: "/auth/mosaic-top.jpg", alt: "Knit top on a hanger" },
  { src: "/auth/mosaic-books.jpg", alt: "Stack of books with glasses" },
  { src: "/auth/mosaic-headphones.jpg", alt: "Woman wearing headphones" },
  { src: "/auth/mosaic-top.jpg", alt: "Knit top on a hanger" },
  { src: "/auth/mosaic-headphones.jpg", alt: "Woman wearing headphones" },
  { src: "/auth/mosaic-books.jpg", alt: "Stack of books with glasses" },
];

/**
 * UX-004: the mosaic was stock photography of an Apple Watch, Nike shoes and
 * an Xbox controller, which ODOS doesn't sell. It now shows six real listings
 * from the catalogue (the same cached request the storefront makes), and
 * falls back to the neutral tiles only if the API is down.
 */
async function loadMosaic(): Promise<{ src: string; alt: string }[]> {
  try {
    const products = await catalogService.products({ limit: 60 });
    // Only photos the site may show: `Media` turns any other host into an
    // initials tile, which is what a "photographed" mosaic looked like.
    const tiles = products
      .map((p) => ({ src: p.images.find((image) => isOwnedImage(image)), alt: p.name }))
      .filter((tile): tile is { src: string; alt: string } => Boolean(tile.src))
      .slice(0, 6);
    // Many listings have no photo yet. Three real ones, repeated, still beat
    // stock photos of things ODOS doesn't sell.
    if (tiles.length < 3) return fallbackMosaic;
    return Array.from({ length: 6 }, (_, i) => tiles[i % tiles.length]);
  } catch {
    return fallbackMosaic;
  }
}

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const mosaic = await loadMosaic();
  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        {/* A header, not a bare div. The logo and the theme toggle sat outside
            every landmark, so a screen reader user moving by region skipped
            straight past the only way back to the site -- and axe flagged the
            page as having content belonging to nothing. */}
        <header className="flex items-center justify-between">
          <Link href="/" className="text-2xl font-bold tracking-tight" aria-label="ODOS home">
            odos<span className="text-accent">.</span>
          </Link>
          <ThemeToggle />
        </header>
        <main className="grid flex-1 place-items-center py-12">{children}</main>
      </div>

      <aside className="relative hidden overflow-hidden bg-surface-muted p-12 lg:flex lg:flex-col lg:justify-between" aria-hidden>
        <div className="grid grid-cols-3 gap-4">
          {mosaic.map((tile, index) => (
            <Media
              key={`${index}-${tile.src}`}
              src={tile.src}
              alt={tile.alt}
              name={tile.alt}
              sizes="20vw"
              className={`rounded-3xl ${index % 2 === 0 ? "aspect-3/4" : "aspect-square"}`}
            />
          ))}
        </div>
        {/* The same promise the home page leads with. Someone arriving here
            from the hero should not be met with a different tagline for the
            same product. */}
        <p className="max-w-sm text-2xl leading-snug font-semibold">
          Everything you love. Every store.{" "}
          <span className="text-accent">One marketplace.</span>
        </p>
      </aside>
    </div>
  );
}
