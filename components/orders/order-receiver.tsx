"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useSetReceiver } from "@/hooks/use-orders";
import type { Order } from "@/types/order";

const textButton =
  "press inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:text-accent disabled:opacity-60";

/** Lets the shopper name someone else who will take the delivery. */
export function OrderReceiver({ order }: { order: Order }) {
  const save = useSetReceiver(order.id);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  const problem = save.isError && (
    <p role="alert" className="mt-2 text-sm text-danger">
      {save.error.message || "We couldn't save that. Please try again."}
    </p>
  );
  const edit = () => {
    setName(order.receiverName ?? "");
    save.reset();
    setEditing(true);
  };

  if (editing) {
    return (
      <form
        className="mt-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(name.trim(), { onSuccess: () => setEditing(false) });
        }}
      >
        <Field
          id="receiver-name"
          label="Who will receive it?"
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          autoFocus
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p className="mt-1.5 text-[13px] leading-5 text-muted">Send them your code. They need it at the door.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="submit" variant="accent" disabled={!name.trim() || save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
          <Button variant="outline" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
        {problem}
      </form>
    );
  }

  return (
    <div className="mt-2">
      {order.receiverName ? (
        <>
          <p className="break-words">
            <span className="font-medium">{order.receiverName}</span> will receive it
          </p>
          <div className="flex flex-wrap gap-x-5">
            <button type="button" className={textButton} onClick={edit}>
              Change
            </button>
            <button type="button" className={textButton} disabled={save.isPending} onClick={() => save.mutate(null)}>
              I&apos;ll receive it myself
            </button>
          </div>
        </>
      ) : (
        <button type="button" className={textButton} onClick={edit}>
          Someone else will receive it
        </button>
      )}
      {problem}
    </div>
  );
}
