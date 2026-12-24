"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhoneVerification } from "@/components/account/phone-verification";
import { RequireLogin } from "@/components/auth/require-login";
import { formatPhoneInput } from "@/libs/phone";

/**
 * The optional step after email verification.
 *
 * A page of its own rather than a dialog, because it is a fork in a journey:
 * verify now, or skip and carry on shopping. The brief is explicit that an
 * unverified phone must never block entry to ODOS, so Skip is a real control
 * of equal weight, not a dismissal tucked in a corner.
 *
 * The OTP itself is `PhoneVerification`, already used in the account area —
 * it owns the send, cooldown, validation and verify logic. Rebuilding that
 * here would be a second implementation of the same flow, drifting from the
 * first.
 */
export function VerifyPhoneStep({ initialPhone, next }: { initialPhone: string; next: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState(formatPhoneInput(initialPhone));
  const [verified, setVerified] = useState(false);

  // Stable, so the effect reporting it up does not re-run on every render.
  const onVerifiedChange = useCallback((next: boolean) => setVerified(next), []);

  const leave = () => {
    router.replace(next);
    router.refresh();
  };

  return (
    <RequireLogin
      next={`/verify-phone${initialPhone ? `?phone=${encodeURIComponent(initialPhone)}` : ""}`}
      message="Log in to verify your phone number."
    >
      <div className="w-full max-w-sm">
        <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
          <ShieldCheck className="size-6" aria-hidden />
        </span>

        <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em]">Verify your phone</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          This is optional. A verified number lets vendors and riders reach you about a delivery — you can do it
          now, or any time from your profile.
        </p>

        <div className="mt-6">
          <PhoneVerification phone={phone} onPhoneChange={setPhone} onVerifiedChange={onVerifiedChange} />
        </div>

        {/* Once the number is verified there is nothing left to skip, and
            offering it reads as though the verification did not take. The
            button becomes the way forward instead of the way around. */}
        <Button
          type="button"
          variant={verified ? "accent" : "outline"}
          size="lg"
          className="mt-6 w-full"
          onClick={leave}
        >
          {verified ? "Continue" : "Skip for now"}
        </Button>

        {!verified && (
          <p className="mt-3 text-center text-xs text-muted">
            Skipping keeps your number on file, unverified. Nothing on ODOS is locked behind it.
          </p>
        )}
      </div>
    </RequireLogin>
  );
}
