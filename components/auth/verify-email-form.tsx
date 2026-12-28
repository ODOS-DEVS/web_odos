"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useConfirmEmailVerification, useResendEmailVerification } from "@/hooks/use-auth";
import { ApiError } from "@/services/http";

/** `paul@odos.market` -> `p••l@odos.market`. Enough to recognise, not enough to harvest. */
function maskEmail(address: string) {
  const [local, domain] = address.split("@");
  if (!local || !domain) return address;
  if (local.length <= 2) return `${local[0]}••@${domain}`;
  return `${local[0]}${"•".repeat(Math.min(local.length - 2, 6))}${local[local.length - 1]}@${domain}`;
}

const RESEND_COOLDOWN_SECONDS = 60;

/**
 * The step between creating an account and having one.
 *
 * A dedicated page rather than a dialog: people check email on another device
 * and come back, and a modal cannot survive that. Everything needed to finish
 * — the address, the code box, resend, and a way out — is addressable at a
 * URL, so returning later lands in the same place.
 */
export function VerifyEmailForm({ email, phone, next }: { email: string; phone: string; next: string }) {
  const router = useRouter();
  const confirm = useConfirmEmailVerification();
  const resend = useResendEmailVerification();

  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    timer.current = setInterval(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [cooldown]);

  // Arriving here without an address means a hand-edited URL or a lost
  // redirect. There is nothing to verify against, so send them somewhere useful.
  if (!email) {
    return (
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold tracking-[-0.03em]">Verify your email</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          We don&apos;t know which account to verify. Log in and we&apos;ll take you straight back here.
        </p>
        <Button type="button" size="lg" className="mt-6 w-full" onClick={() => router.replace("/login")}>
          Go to log in
        </Button>
      </div>
    );
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.length !== 6 || confirm.isPending) return;

    confirm.mutate(
      { email, code },
      {
        onSuccess: () => {
          toast.success("Email verified — welcome to ODOS");
          // Phone verification is optional and must never block entry, so it
          // is offered next only when a number was given, and it can be
          // skipped from there.
          router.replace(
            phone
              ? `/verify-phone?phone=${encodeURIComponent(phone)}${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`
              : next,
          );
          router.refresh();
        },
      },
    );
  };

  const onResend = () => {
    if (cooldown > 0 || resend.isPending) return;
    resend.mutate(email, {
      onSuccess: () => {
        setCooldown(RESEND_COOLDOWN_SECONDS);
        toast.success("If that address needs verifying, a new code is on its way.");
      },
      onError: (error) =>
        toast.error(
          error instanceof ApiError ? error.message : "We couldn't send that just now. Try again shortly.",
        ),
    });
  };

  const error = confirm.error;
  const message =
    error instanceof ApiError
      ? error.message
      : error
        ? "We couldn't reach ODOS just then. Check your connection and try again."
        : null;

  return (
    <div className="w-full max-w-sm">
      <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
        <MailCheck className="size-6" aria-hidden />
      </span>

      <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em]">Check your email</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        We sent a six-digit code to <span className="font-medium text-foreground">{maskEmail(email)}</span>. Enter it
        to finish setting up your account — you&apos;ll need this before you can shop.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field
          id="code"
          label="Six-digit code"
          inputMode="numeric"
          autoComplete="one-time-code" pattern="[0-9]*" enterKeyHint="go"
          placeholder="123456"
          required
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
        />

        {message && (
          <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
            {message}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={code.length !== 6 || confirm.isPending}>
          {confirm.isPending ? "Verifying…" : "Verify and continue"}
        </Button>
      </form>

      <div className="mt-4 space-y-2 text-center text-sm">
        <button
          type="button"
          onClick={onResend}
          disabled={cooldown > 0 || resend.isPending}
          className="press inline-flex min-h-11 items-center px-2 text-muted hover:text-foreground disabled:opacity-60"
        >
          {resend.isPending
            ? "Sending…"
            : cooldown > 0
              ? `Send a new code in ${cooldown}s`
              : "Didn't get it? Send a new code"}
        </button>
      </div>

      <div className="mt-6 rounded-xl bg-surface-muted px-4 py-3 text-[13px] leading-5 text-foreground/80">
        <p>
          Wrong address?{" "}
          <Link href="/signup" className="font-medium text-foreground underline underline-offset-2">
            Sign up again
          </Link>{" "}
          with the right one — the unverified account won&apos;t get in the way.
        </p>
        <p className="mt-2">
          Already verified on another device?{" "}
          <Link href="/login" className="font-medium text-foreground underline underline-offset-2">
            Log in
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
