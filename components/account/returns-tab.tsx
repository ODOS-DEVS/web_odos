"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { ChevronLeft, ImagePlus, PackageSearch, X } from "lucide-react";
import type { ReturnEligibleItem, ReturnRequestType } from "@/types/returns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, inputClass } from "@/components/ui/field";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useQueryParam } from "@/hooks/use-query-param";
import { useOrders } from "@/hooks/use-orders";
import { useReturnRequestForItem, useReturns } from "@/hooks/use-returns";
import { deliveredAtFrom } from "@/libs/orders";
import { cn } from "@/libs/cn";
import { formatDate, formatMoney } from "@/libs/format";
import { returnStatusCopy } from "@/libs/return-status";
import type { Order } from "@/types/order";

/** Every line of a delivered package, which is exactly what the API will accept a request against. */
function returnEligibleItems(orders: Order[]): ReturnEligibleItem[] {
  const items: ReturnEligibleItem[] = [];
  for (const order of orders) {
    for (const pkg of order.packages) {
      if (pkg.status !== "delivered") continue;
      const deliveredAt = deliveredAtFrom(order.timeline) ?? order.placedAt;
      for (const item of pkg.items) {
        // Lines the seller doesn't take back would only open a form the API refuses.
        if (!item.returnable) continue;
        items.push({
          id: item.id,
          orderId: order.id,
          orderNumber: order.number,
          name: item.name,
          imageUrl: item.imageUrl,
          variant: [item.size, item.color].filter(Boolean).join(", "),
          deliveredAt,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        });
      }
    }
  }
  return items;
}

const REQUEST_TYPES: { id: ReturnRequestType; label: string }[] = [
  { id: "refund", label: "Refund" },
  { id: "exchange", label: "Exchange" },
  { id: "return", label: "Return" },
];

const outlinePill = "press inline-flex h-9 pointer-coarse:h-11 items-center justify-center rounded-lg border border-line px-3.5 text-sm font-medium hover:border-foreground/40 hover:bg-surface-muted/60";

function ItemSummary({ item }: { item: ReturnEligibleItem }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Media src={item.imageUrl} name={item.name} sizes="56px" className="size-14 shrink-0 rounded-lg" />
      <div className="min-w-0">
        <p className="line-clamp-2 text-[15px] font-semibold break-words">{item.name}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
          {item.variant && <span>{item.variant}</span>}
          <span>Delivered {formatDate(item.deliveredAt)}</span>
        </p>
        <p className="flex flex-wrap gap-x-3 text-[13px] text-muted tabular-nums">
          <span>Qty {item.quantity}</span>
          <span>{formatMoney(item.unitPrice)} each</span>
        </p>
      </div>
    </div>
  );
}

function ReturnRequestForm({ item, onCancel, onSubmitted }: { item: ReturnEligibleItem; onCancel: () => void; onSubmitted: () => void }) {
  const { submit } = useReturns();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<ReturnRequestType>("refund");
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);

  const onAddPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setPhotos((prev) => [...prev, ...files].slice(0, 3));
    event.target.value = "";
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason.trim() || submit.isPending) return;
    submit.mutate(
      {
        orderId: item.orderId,
        orderItemId: item.id,
        type,
        quantity,
        reason: reason.trim(),
        details: details.trim(),
        images: photos,
      },
      {
        onSuccess: () => {
          toast.success("Return request submitted");
          onSubmitted();
        },
        onError: (error) => toast.error(error instanceof Error ? error.message : "We couldn't submit that request"),
      },
    );
  };

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
      <div>
        <button
          type="button"
          onClick={onCancel}
          className="-ml-1 inline-flex min-h-11 items-center gap-1 pr-2 text-sm text-muted hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          All returns
        </button>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">New return request</h2>
      </div>

      <div className="rounded-xl border border-line p-4">
        <ItemSummary item={item} />
      </div>

      <div className="border-t border-line pt-6">
        <h3 id="return-type-label" className="text-sm font-semibold">Request type</h3>
        <div role="group" aria-labelledby="return-type-label" className="mt-3 flex flex-wrap gap-2">
          {REQUEST_TYPES.map((t) => (
            <TogglePill key={t.id} selected={type === t.id} onClick={() => setType(t.id)}>
              {t.label}
            </TogglePill>
          ))}
        </div>
      </div>

      <div className="border-t border-line pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-48">
            <h3 className="text-sm font-semibold">Quantity</h3>
            <p className="mt-0.5 text-xs text-muted">Select how many units of this item should be reviewed or returned.</p>
          </div>
          <QuantityStepper value={quantity} onChange={setQuantity} max={item.quantity} className="shrink-0" />
        </div>
      </div>

      <div className="space-y-5 border-t border-line pt-6">
        <Field
          id="reason"
          label="Reason"
          placeholder="What's the issue with this item?"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div>
          <label htmlFor="details" className="mb-1.5 block text-sm font-medium">
            Extra details
          </label>
          <textarea
            id="details"
            rows={3}
            placeholder="Any extra details?"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className={cn(inputClass, "h-auto min-h-24 resize-none py-3")}
          />
          <p className="mt-1.5 text-xs text-muted">Optional. Add helpful details like damage, sizing, or incorrect colour.</p>
        </div>
      </div>

      <div className="border-t border-line pt-6">
        <h3 className="text-sm font-semibold">Photo evidence</h3>
        <p className="mt-0.5 text-xs text-muted">Add up to 3 photos to support your request</p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={photos.length >= 3}
            className="press inline-flex h-9 pointer-coarse:h-11 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium hover:border-foreground/40 hover:bg-surface-muted/60 disabled:pointer-events-none disabled:opacity-50"
          >
            <ImagePlus className="size-4" aria-hidden />
            Add photo
          </button>
          <input ref={photoInputRef} type="file" accept="image/*" multiple onChange={onAddPhotos} className="sr-only" tabIndex={-1} aria-hidden />
        </div>

        {photos.length > 0 && (
          <ul className="mt-3 space-y-2">
            {photos.map((file, i) => (
              <li key={`${file.name}-${i}`} className="flex items-center justify-between gap-3 rounded-lg border border-line py-1 pr-1 pl-3 text-sm">
                <span className="min-w-0 truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                  aria-label={`Remove ${file.name}`}
                  className="press grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-muted pointer-coarse:size-11"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" size="lg" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="lg">
          Submit request
        </Button>
      </div>
    </form>
  );
}

function ReturnItemCard({ item, onStart }: { item: ReturnEligibleItem; onStart: () => void }) {
  const request = useReturnRequestForItem(item.id);
  const status = request ? returnStatusCopy(request.status) : null;

  return (
    <li className="py-5 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ItemSummary item={item} />
        {status ? (
          <Badge tone={status.tone} className="shrink-0">
            {status.label}
          </Badge>
        ) : (
          <button type="button" onClick={onStart} aria-label={`Start a return request for ${item.name}`} className={`${outlinePill} shrink-0 max-sm:w-full`}>
            Start request
          </button>
        )}
      </div>
      {status && <p className="mt-3 text-[13px] text-muted sm:pl-[4.25rem]">{status.next}</p>}
    </li>
  );
}

export function ReturnsTab() {
  const [activeItemId, setActiveItemId] = useQueryParam("returnItem");
  const orders = useOrders();
  const items = returnEligibleItems(orders.data ?? []);
  const activeItem = items.find((i) => i.id === activeItemId) ?? null;

  if (activeItem) {
    return (
      <ReturnRequestForm
        item={activeItem}
        onCancel={() => setActiveItemId(null)}
        onSubmitted={() => setActiveItemId(null)}
      />
    );
  }

  if (!orders.data) {
    return orders.isError ? (
      <QueryError error={orders.error} onRetry={() => orders.refetch()} title="We couldn’t load your returns" />
    ) : (
      <div className="space-y-5" aria-busy="true" aria-label="Loading your returns">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<PackageSearch className="size-6 text-muted" aria-hidden />}
        iconBadge
        title="Nothing to return yet"
        description="Delivered items show up here with an option to request a refund, exchange, or return."
      />
    );
  }

  return (
    <div>
      <p className="max-w-prose text-sm leading-6 text-muted">
        Delivered items you can ask to refund, exchange or return. Each request shows its status here once sent.
      </p>
      <ul className="mt-6 divide-y divide-line border-t border-line pt-5">
        {items.map((item) => (
          <ReturnItemCard key={item.id} item={item} onStart={() => setActiveItemId(item.id)} />
        ))}
      </ul>
    </div>
  );
}
