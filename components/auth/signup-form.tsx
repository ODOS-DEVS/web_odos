"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { PasswordField } from "@/components/auth/password-field";
import { useSignup } from "@/hooks/use-auth";
import { assessPassword } from "@/libs/password";
import { ApiError } from "@/services/http";
import { emailProblem, phoneProblem, signupRateLimitMessage } from "@/libs/signup-validation";

/**
 * Creating an account.
 *
 * Signing up no longer signs you in — the API refuses an unverified account,
 * which is the point of verification. So this ends by handing off to
 * /verify-email with the address and whether a phone number was given, and
 * that page finishes the job.
 */
export function SignupForm({ next = "/" }: { next?: string }) {
  const router = useRouter();
  const signup = useSignup();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  // Shown once a field has been left, not while the person is still typing.
  const [touched, setTouched] = useState<{ email?: boolean; phone?: boolean }>({});

  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const verdict = assessPassword(password, { email, name: fullName });
  const emailIssue = emailProblem(email);
  const phoneIssue = phoneProblem(phone);
  const canSubmit =
    Boolean(firstName.trim() && lastName.trim()) &&
    !emailIssue &&
    !phoneIssue &&
    verdict.acceptable &&
    password === confirm;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || signup.isPending) return;

    const address = email.trim().toLowerCase();
    signup.mutate(
      {
        // The API stores one name field, and mobile reads it. Splitting the
        // input without splitting the column keeps both clients on one record.
        full_name: fullName,
        email: address,
        password,
        phone_number: phone.trim() || undefined,
      },
      {
        onSuccess: () => {
          const params = new URLSearchParams({ email: address });
          if (phone.trim()) params.set("phone", phone.trim());
          if (next !== "/") params.set("next", next);
          // `replace`, so Back does not return to a filled form that would
          // create a second account on resubmit.
          router.replace(`/verify-email?${params.toString()}`);
        },
      },
    );
  };

  const error = signup.error;
  const status = error instanceof ApiError ? error.status : null;
  const message = !error
    ? null
    : status === 409
      ? null // handled inline, below the email field
      : status === 429
        ? signupRateLimitMessage()
        : error instanceof ApiError
        ? error.message
        : "We couldn't reach ODOS just then. Check your connection and try again.";

  // A 409 means something is already taken, but not necessarily the email:
  // the API enforces unique phone numbers too, and pointing at the wrong
  // field leaves someone staring at a correct address being told it is used.
  const conflict = status === 409 && error instanceof ApiError ? error.message : null;
  const phoneTaken = Boolean(conflict && /phone/i.test(conflict));
  const emailTaken = Boolean(conflict) && !phoneTaken;

  return (
    <div className="w-full max-w-sm">
      <h1 className="text-3xl font-bold tracking-[-0.03em]">Create your account</h1>
      <p className="mt-2 text-sm text-muted">Shop many vendors and check out once.</p>

      <GoogleSignIn
        onSuccess={() => {
          router.replace(next);
          router.refresh();
        }}
      />

      <div className="my-6 flex items-center gap-3 text-xs text-muted" role="separator">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field
            id="firstName"
            label="First name"
            autoComplete="given-name"
            required
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
          <Field
            id="lastName"
            label="Last name"
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </div>

        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
          error={
            emailTaken ? "An account already uses this email." : touched.email && email ? (emailIssue ?? undefined) : undefined
          }
        />

        {emailTaken && (
          <p className="-mt-2 text-sm text-muted">
            <Link href="/login" className="font-medium text-foreground underline underline-offset-2">
              Log in instead
            </Link>
            {" or "}
            <Link href="/forgot-password" className="font-medium text-foreground underline underline-offset-2">
              reset your password
            </Link>
            .
          </p>
        )}

        <Field
          id="phone"
          label="Phone number"
          hint="Optional — for delivery updates. You can verify it later."
          type="tel"
          autoComplete="tel"
          placeholder="024 123 4567"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
          error={
            phoneTaken
              ? "Another account already uses this phone number."
              : touched.phone
                ? (phoneIssue ?? undefined)
                : undefined
          }
        />

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          context={{ email, name: fullName }}
        />
        <PasswordField
          id="confirmPassword"
          label="Confirm password"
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

        <p className="text-xs leading-5 text-muted">
          By creating an account you agree to the ODOS{" "}
          <Link href="/terms" className="font-medium text-foreground underline underline-offset-2">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="font-medium text-foreground underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>

        <Button type="submit" size="lg" className="w-full" disabled={!canSubmit || signup.isPending}>
          {signup.isPending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link
          href={next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          className="font-medium text-foreground underline underline-offset-2"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}
