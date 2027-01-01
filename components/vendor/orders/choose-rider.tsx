"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { QueryError } from "@/components/ui/query-error";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { useChangeRider, useChooseRider, useRequestCourier, useRiderOptions } from "@/hooks/use-vendor";
import { cn } from "@/libs/cn";
import { changeRiderReasons, riderAvailability, vehicleLabel } from "@/libs/vendor-delivery";
import type { RiderOption, VendorOrder } from "@/types/vendor";

/** Any ODOS rider: the nearest are asked first. */
const ANYONE = "anyone";

/** Who carries this order: one of the shop's riders, or an ODOS rider near the shop. */
export function ChooseRiderDialog({ order, open, onClose }: { order: VendorOrder; open: boolean; onClose: () => void }) {
  const options = useRiderOptions(order.id, open);
  const choose = useChooseRider();
  const request = useRequestCourier();
  const [picked, setPicked] = useState<string | null>(null);
  const pending = choose.isPending || request.isPending;
  const riders = options.data;
  const alreadyAsking = Boolean(order.delivery && order.delivery.status === "offered" && order.delivery.fleet === "odos");
  const chosen = riders && [...riders.own, ...riders.odos].find((r) => r.id === picked);
  const isOwn = Boolean(riders?.own.some((r) => r.id === picked));

  const close = () => {
    setPicked(null);
    onClose();
  };

  const confirm = () => {
    const done = {
      onSuccess: () => {
        toast.success(
          isOwn && chosen
            ? `${chosen.name} has this order`
            : chosen
              ? `We're asking ${chosen.name}. If they can't take it, we'll ask other riders nearby.`
              : "We're asking the ODOS riders nearest your shop",
        );
        close();
      },
      onError: (e: Error) => {
        toast.error(e.message || "We couldn't do that. Try again.");
        void options.refetch();
      },
    };
    if (picked === ANYONE) request.mutate(order.id, done);
    else if (picked) choose.mutate({ orderId: order.id, courierId: picked }, done);
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Choose a rider"
      description={`For order ${order.number}. When an ODOS rider delivers it, the delivery fee goes to them.`}
      footer={
        <>
          <Button type="button" size="lg" className="w-full" disabled={!picked || pending} onClick={confirm}>
            {pending ? "Please wait…" : isOwn && chosen ? `Give it to ${chosen.name.split(" ")[0]}` : chosen ? `Ask ${chosen.name.split(" ")[0]}` : "Ask for a rider"}
          </Button>
          <Button type="button" variant="outline" size="lg" className="w-full" disabled={pending} onClick={close}>
            Cancel
          </Button>
        </>
      }
    >
      {options.isError ? (
        <QueryError title="We couldn't load the riders" error={options.error} onRetry={() => options.refetch()} />
      ) : !riders ? (
        <div className="h-40 animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />
      ) : !riders.canChoose ? (
        <p className="rounded-lg bg-surface-muted p-4 text-sm">A rider already has this order, or it isn&apos;t packed yet.</p>
      ) : (
        <div className="space-y-5">
          {riders.own.length > 0 && (
            <Riders title="Your riders" riders={riders.own} picked={picked} onPick={setPicked} />
          )}
          <Riders title="ODOS riders near your shop" riders={riders.odos} picked={picked} onPick={setPicked}>
            {!alreadyAsking && (
              <Choice id={ANYONE} name="Whoever can come soonest" detail="We ask the nearest riders first, then further out" picked={picked} onPick={setPicked} />
            )}
          </Riders>
          {alreadyAsking && (
            <p className="text-[13px] text-muted">
              ODOS riders are being asked already. Pick one to ask them first, or leave it and we&apos;ll keep looking.
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}

/** The rider hasn't collected it and the shop wants someone else. */
export function ChangeRiderDialog({ order, open, onClose }: { order: VendorOrder; open: boolean; onClose: () => void }) {
  const change = useChangeRider();
  const [reason, setReason] = useState<string | null>(null);
  const close = () => {
    setReason(null);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Ask for another rider?"
      description={`${order.delivery?.riderName ?? "The rider"} will be told this order is no longer theirs, and we'll look for someone else.`}
      footer={
        <>
          <Button
            type="button"
            size="lg"
            className="w-full"
            disabled={!reason || change.isPending}
            onClick={() =>
              reason &&
              change.mutate(
                { orderId: order.id, reason },
                {
                  onSuccess: () => {
                    toast.success("We're looking for another rider");
                    close();
                  },
                  onError: (e) => toast.error(e.message || "We couldn't change the rider. Try again."),
                },
              )
            }
          >
            {change.isPending ? "Please wait…" : "Find another rider"}
          </Button>
          <Button type="button" variant="outline" size="lg" className="w-full" disabled={change.isPending} onClick={close}>
            Keep this rider
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Why?</legend>
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {changeRiderReasons(order.delivery?.fleet).map((text) => (
            <Choice key={text} id={text} name={text} picked={reason} onPick={setReason} group="change-rider" />
          ))}
        </div>
      </fieldset>
    </Dialog>
  );
}

function Riders({
  title,
  riders,
  picked,
  onPick,
  children,
}: {
  title: string;
  riders: RiderOption[];
  picked: string | null;
  onPick: (id: string) => void;
  children?: ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">{title}</legend>
      {riders.length > 0 || children ? (
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {children}
          {riders.map((rider) => (
            <Choice
              key={rider.id}
              id={rider.id}
              name={rider.name}
              detail={[
                vehicleLabel(rider.vehicleType),
                rider.rating !== null && `rated ${rider.rating.toFixed(1)}`,
                rider.totalDeliveries > 0 && `${rider.totalDeliveries} ${rider.totalDeliveries === 1 ? "delivery" : "deliveries"}`,
              ]
                .filter(Boolean)
                .join(", ")}
              side={riderAvailability(rider)}
              disabled={rider.state === "busy"}
              picked={picked}
              onPick={onPick}
            />
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-muted">None are close enough right now.</p>
      )}
    </fieldset>
  );
}

function Choice({
  id,
  name,
  detail,
  side,
  disabled,
  picked,
  onPick,
  group = "choose-rider",
}: {
  id: string;
  name: string;
  detail?: string;
  side?: string;
  disabled?: boolean;
  picked: string | null;
  onPick: (id: string) => void;
  group?: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-foreground",
        picked === id && "bg-surface-muted",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <input
        type="radio"
        name={group}
        value={id}
        checked={picked === id}
        disabled={disabled}
        onChange={() => onPick(id)}
        className="size-4 shrink-0 accent-accent"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium break-words">{name}</span>
        {detail && <span className="block text-[13px] text-muted">{detail}</span>}
      </span>
      {side && <span className="shrink-0 text-[13px] text-muted tabular-nums">{side}</span>}
    </label>
  );
}

function Dialog({
  open,
  onClose,
  title,
  description,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const heading = useId();
  useScrollLockedEscape(open, onClose, ref);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px]" />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={heading}
        className="rise-in relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-line bg-surface shadow-xl sm:max-w-md sm:rounded-2xl"
      >
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 id={heading} className="text-lg font-semibold">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">{children}</div>
        <div className="flex flex-col gap-2.5 border-t border-line px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}
