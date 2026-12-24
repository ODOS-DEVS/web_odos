"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useForgotPassword } from "@/hooks/use-auth";
import { ApiError } from "@/services/http";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Step one of recovery: ask for the address.
 *
 * The confirmation is deliberately the same whether or not the address has an
 * account. Telling someone "no account with that email" turns this form into a
 * way to discover who shops on ODOS, and the API already answers identically
 * for the same reason — this just avoids undoing that in the UI.
 */
export function ForgotPasswordForm() {
  const router = useRouter();
  const request = useForgotPassword();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = email.trim().toLowerCase();

    if (!EMAIL_SHAPE.test(address)) {
      setInvalid("Enter a valid email address.");
      return;
    }
    setInvalid(null);
    if (request.isPending) return;

    request.mutate(address, { onSuccess: () => setSent(true) });
  };

  if (sent) {
    return (
      <div className="w-full max-w-sm">
        <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em]">Check your email</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          If <span className="font-medium text-foreground">{email.trim().toLowerCase()}</span> has an ODOS account,
          we&apos;ve sent it a six-digit code. It expires shortly, so use it soon.
        </p>

        <Button
          type="button"
          size="lg"
          className="mt-6 w-full"
          onClick={() => router.push(`/reset-password?email=${encodeURIComponent(email.trim().toLowerCase())}`)}
        >
          I have the code
        </Button>

        <button
          type="button"
          onClick={() => setSent(false)}
          className="press mt-3 w-full text-center text-sm text-muted hover:text-foreground"
        >
          Use a different email address
        </button>

        <p className="mt-6 rounded-xl bg-surface-muted px-4 py-3 text-[13px] leading-5 text-foreground/80">
          No email after a few minutes? Check your spam folder. If the address has no ODOS account, nothing was sent —
          you can{" "}
          <Link href="/signup" className="font-medium text-foreground underline underline-offset-2">
            create an account
          </Link>{" "}
          instead.
        </p>
      </div>
    );
  }

  // A failed request is still not allowed to reveal whether the account exists,
  // so only genuine faults (network, outage) surface as errors here.
  const error = request.error;
  const message =
    error instanceof ApiError
      ? error.message
      : error
        ? "We couldn't reach ODOS just then. Check your connection and try again."
        : null;

  return (
    <div className="w-full max-w-sm">
      <Link
        href="/login"
        className="press -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to log in
      </Link>

      <h1 className="mt-5 text-3xl font-bold tracking-[-0.03em]">Forgot your password?</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Enter the email address on your ODOS account and we&apos;ll send you a code to set a new password.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          required
          autoFocus
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (invalid) setInvalid(null);
          }}
          error={invalid ?? undefined}
        />

        {message && (
          <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
            {message}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={request.isPending}>
          {request.isPending ? "Sending…" : "Send reset code"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-2">
          Log in
        </Link>
      </p>
    </div>
  );
}
