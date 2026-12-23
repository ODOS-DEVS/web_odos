"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { productHref } from "@/libs/product-url";
import { Drawer } from "@/components/ui/drawer";
import { Media } from "@/components/ui/media";
import { Price } from "@/components/ui/price";
import { ButtonLink } from "@/components/ui/button";
import { itemCount } from "@/libs/money-text";

/** Header trigger for a right-side drawer listing saved products. Owns its own open state. */
export function FavoritesButton() {
  const [open, setOpen] = useState(false);
  const { ready, items, count, remove, clear } = useFavorites();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press relative grid size-9 place-items-center rounded-full hover:bg-surface-muted min-[320px]:size-10"
        aria-label={ready && count > 0 ? `Favorites, ${itemCount(count)}` : "Favorites"}
      >
        <Heart className="size-4.5 min-[320px]:size-5" aria-hidden />
        {ready && count > 0 && (
          <span className="absolute top-0 right-0 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] leading-4 font-semibold text-accent-foreground tabular-nums min-[320px]:-top-0.5 min-[320px]:-right-0.5 min-[320px]:min-w-5 min-[320px]:text-[11px] min-[320px]:leading-5">
            {count}
          </span>
        )}
      </button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        side="right"
        title={count > 0 ? `Favorites (${count})` : "Favorites"}
        labelId="favorites-drawer-heading"
      >
        <div className="flex-1 overflow-y-auto px-5 py-6">
          {items.length === 0 ? (
            <div className="grid place-items-center py-16 text-center">
              <Heart className="size-10 text-muted" aria-hidden />
              <h3 className="mt-4 text-base font-semibold">No favorites yet</h3>
              <p className="mt-1.5 max-w-50 text-sm text-muted">Tap the heart on any product to save it here.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-3">
                  <Link href={productHref({ id: item.productId, name: item.name })} onClick={() => setOpen(false)} className="shrink-0">
                    <Media src={item.imageUrl} name={item.name} className="size-16 rounded-xl" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={productHref({ id: item.productId, name: item.name })}
                      onClick={() => setOpen(false)}
                      className="line-clamp-2 text-sm font-medium hover:underline"
                    >
                      {item.name}
                    </Link>
                    <Price value={item.price} compareAt={item.compareAtPrice ?? undefined} className="mt-1" />
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.productId)}
                    aria-label={`Remove ${item.name} from favorites`}
                    className="press grid size-8 shrink-0 place-items-center self-start rounded-full text-muted hover:bg-surface-muted hover:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-line px-5 py-4">
            {/* The drawer is a peek; the full list lives on its own page where items can be
                checked against live stock and moved into the cart. */}
            <ButtonLink href="/wishlist" variant="primary" size="lg" className="w-full" onClick={() => setOpen(false)}>
              <Heart className="size-4" aria-hidden />
              View all saved items
            </ButtonLink>
            <ButtonLink href="/products" variant="outline" size="lg" className="w-full" onClick={() => setOpen(false)}>
              <ShoppingBag className="size-4" aria-hidden />
              Keep shopping
            </ButtonLink>
            <button
              type="button"
              onClick={clear}
              className="press w-full text-center text-xs text-muted underline underline-offset-2 hover:text-foreground"
            >
              Clear all favorites
            </button>
          </div>
        )}
      </Drawer>
    </>
  );
}
