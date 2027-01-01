"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { useDeleteAccount, useDeletionCheck } from "@/hooks/use-auth";

/** For people who sign in with Google or Apple, who have no password to give. */
const WORD = "DELETE";

/** The same steps as the app: what must be settled first, a tick, then the password. */
export function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [proof, setProof] = useState("");
  const [asking, setAsking] = useState(false);
  const check = useDeletionCheck(open);
  const remove = useDeleteAccount();

  if (!open) {
    return (
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Delete my account
      </Button>
    );
  }
  if (check.isError && !check.data) {
    return <QueryError error={check.error} onRetry={() => check.refetch()} title="We couldn’t check your account" />;
  }
  if (!check.data) return <div className="h-40 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;

  if (!check.data.can_delete) {
    return (
      <div role="status" className="rounded-xl bg-warning-soft p-4 text-sm">
        <p className="font-medium">You can’t delete it yet</p>
        <ul className="mt-2 space-y-1.5">
          {check.data.blockers.map((blocker) => (
            <li key={blocker}>{blocker}</li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="sm" className="mt-4" disabled={check.isFetching} onClick={() => check.refetch()}>
          {check.isFetching ? "Checking…" : "Check again"}
        </Button>
      </div>
    );
  }

  const byPassword = check.data.requires_password;
  const ready = understood && (byPassword ? proof.length > 0 : proof.trim().toUpperCase() === WORD);

  const onDelete = async () => {
    try {
      await remove.mutateAsync(byPassword ? proof : null);
      toast.success("Your account has been deleted");
      router.replace("/");
    } catch (error) {
      setAsking(false);
      toast.error(error instanceof Error ? error.message : "We couldn’t delete your account. Try again.");
      void check.refetch();
    }
  };

  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) setAsking(true);
      }}
    >
      <p className="text-sm leading-6 text-muted">
        This can’t be undone. The ODOS and ODOS Rider apps use the same account, and a shop you run closes with it.{" "}
        <Link href="/delete-account" className="text-foreground underline underline-offset-2">
          See what is deleted and what is kept
        </Link>
      </p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-[var(--accent)]"
          checked={understood}
          onChange={(e) => setUnderstood(e.target.checked)}
        />
        I understand that my account is deleted for good.
      </label>
      <Field
        id="delete-proof"
        label={byPassword ? "Your password" : `Type ${WORD} to confirm`}
        type={byPassword ? "password" : "text"}
        autoComplete={byPassword ? "current-password" : "off"}
        value={proof}
        onChange={(e) => setProof(e.target.value)}
      />
      <Button type="submit" disabled={!ready || remove.isPending}>
        Delete my account
      </Button>
      <ConfirmDialog
        open={asking}
        title="Delete your account?"
        description="This can’t be undone."
        confirmLabel="Delete account"
        cancelLabel="Keep my account"
        pending={remove.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={() => void onDelete()}
      />
    </form>
  );
}
