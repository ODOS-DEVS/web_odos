"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { PasswordField } from "@/components/auth/password-field";
import { useForgotPassword, useResetPassword, useVerifyResetCode } from "@/hooks/use-auth";
import { assessPassword } from "@/libs/password";
import { ApiError } from "@/services/http";

type Stage = "code" | "password" | "done";

/**
 * Steps two and three of recovery, on one page.
 *
 * Split into two stages rather than one long form because the code is spent
 * the moment it is checked: letting someone fill in a new password first and
 * only then discover the code expired would throw away work they cannot
 * recover. Verify first, then ask.
 */
export function ResetPasswordForm({ initialEmail }: { initialEmail: string }) {
  const router = useRouter();
  const verify = useVerifyResetCode();
  const reset = useResetPassword();
  const resend = useForgotPassword();

  const [stage, setStage] = useState<Stage>("code");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const verdict = assessPassword(password, { email });
  const canSubmitPassword = verdict.acceptable && password === confirm;

  const onVerify = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (verify.isPending) return;
    verify.mutate(
      { email: email.trim().toLowerCase(), code: code.trim() },
      {
        onSuccess: (result) => {
          setResetToken(result.reset_token);
          setStage("password");
          // The form swapped steps with nothing said, so a correct code and a
          // wrong one both just changed what was on screen. Entering a code is
          // the moment someone is least sure they got it right.
          toast.success("Code accepted — now choose a new password.");
        },
      },
    );
  };

  const onReset = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmitPassword || reset.isPending) return;
    reset.mutate(
      { email: email.trim().toLowerCase(), resetToken, newPassword: password },
      {
        onSuccess: () => setStage("done"),
        onError: (error) => {
          // The token is single-use and short-lived, so the usual cause of a
          // failure here is that it has already been spent or has aged out.
          // Sending them back to the code step is the only way forward.
          if (error instanceof ApiError && (error.status === 400 || error.status === 401 || error.status === 404)) {
            setStage("code");
            setCode("");
            setResetToken("");
            toast.error("That reset link is no longer valid. Request a new code.");
          }
        },
      },
    );
  };

  if (stage === "done") {
    return (
      <div className="w-full max-w-sm">
        <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em]">Password changed</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          You can log in with your new password now. For your security, anyone signed in to this account on another
          device has been signed out.
        </p>
        <Button type="button" size="lg" className="mt-6 w-full" onClick={() => router.replace("/login")}>
          Log in
        </Button>
      </div>
    );
  }

  const activeError = stage === "code" ? verify.error : reset.error;
  const message =
    activeError instanceof ApiError
      ? activeError.message
      : activeError
        ? "We couldn't reach ODOS just then. Check your connection and try again."
        : null;

  return (
    <div className="w-full max-w-sm">
      <Link href="/login" className="press -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Back to log in
      </Link>

      <h1 className="mt-5 text-3xl font-bold tracking-[-0.03em]">Set a new password</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        {stage === "code"
          ? "Enter the six-digit code we emailed you."
          : "Code accepted. Choose a password you haven't used on ODOS before."}
      </p>

      {stage === "code" ? (
        <form onSubmit={onVerify} className="mt-6 space-y-4">
          <Field
            id="email"
            label="Email"
            type="email"
            autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Field
            id="code"
            label="Six-digit code"
            inputMode="numeric"
            autoComplete="one-time-code" pattern="[0-9]*" enterKeyHint="go"
            placeholder="123456"
            required
            autoFocus={Boolean(initialEmail)}
            value={code}
            // Digits only, capped at six: the API rejects anything else, and
            // stripping as they type beats explaining the rule afterwards.
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          />

          {message && (
            <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
              {message}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={verify.isPending || code.length !== 6}>
            {verify.isPending ? "Checking…" : "Continue"}
          </Button>

          <button
            type="button"
            disabled={resend.isPending || !email.trim()}
            onClick={() =>
              resend.mutate(email.trim().toLowerCase(), {
                onSuccess: () => toast.success("If that address has an account, a new code is on its way."),
              })
            }
            className="press min-h-11 w-full text-center text-sm text-muted hover:text-foreground disabled:opacity-50"
          >
            {resend.isPending ? "Sending…" : "Send me a new code"}
          </button>
        </form>
      ) : (
        <form onSubmit={onReset} className="mt-6 space-y-4">
          <PasswordField
            id="newPassword"
            label="New password"
            value={password}
            onChange={setPassword}
            context={{ email }}
          />
          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            value={confirm}
            onChange={setConfirm}
            showMeter={false}
            matchAgainst={password}
          />

          {message && (
            <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
              {message}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={!canSubmitPassword || reset.isPending}>
            {reset.isPending ? "Saving…" : "Change password"}
          </Button>
        </form>
      )}
    </div>
  );
}
