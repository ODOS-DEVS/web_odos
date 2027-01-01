"use client";

import { useState } from "react";
import { MapPin as PinIcon } from "lucide-react";
import { toast } from "sonner";
import { PinPicker } from "@/components/delivery/pin-picker";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useAddOrderLocation } from "@/hooks/use-orders";
import { cn } from "@/libs/cn";
import type { MapPin } from "@/libs/map-pin";
import type { Order } from "@/types/order";

/** For an order placed with only a written address: puts it on the rider's map. */
export function AddLocation({ order, className }: { order: Pick<Order, "id" | "address">; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState<MapPin | null>(null);
  const save = useAddOrderLocation(order.id);

  const submit = () => {
    if (!pin) return;
    save.mutate(pin, {
      onSuccess: () => {
        setOpen(false);
        toast.success("Location added. Your rider gets directions to it.");
      },
    });
  };

  return (
    <>
      <Button variant="accent" className={className} onClick={() => setOpen(true)}>
        <PinIcon className="size-4" aria-hidden />
        Add your location
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add your location"
        labelId={`add-location-${order.id}`}
        footer={
          <Button variant="accent" size="lg" className="w-full" disabled={!pin || save.isPending} onClick={submit}>
            {save.isPending ? "Saving…" : "Save this location"}
          </Button>
        }
      >
        <PinPicker
          value={pin}
          onChange={(next) => {
            setPin(next);
            save.reset();
          }}
          region={order.address.region}
          city={order.address.city}
        />
        {save.isError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {save.error.message || "We couldn't save your location. Please try again."}
          </p>
        )}
      </Sheet>
    </>
  );
}

/** The same, with the reason for it, while no rider is on the map yet. */
export function AddLocationNotice({ order, className }: { order: Pick<Order, "id" | "address">; className?: string }) {
  return (
    <section
      aria-labelledby="add-location-notice"
      className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5", className)}
    >
      <div className="min-w-0 flex-1 basis-56">
        <h2 id="add-location-notice" className="text-[15px] font-semibold">Help your rider find you</h2>
        <p className="mt-0.5 text-sm leading-6 text-muted">Put your address on the map and the rider gets directions to your door.</p>
      </div>
      <AddLocation order={order} />
    </section>
  );
}
