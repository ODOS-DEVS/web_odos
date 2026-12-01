import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { first } from "@/libs/url";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  // Carried from the forgot-password step so the address does not have to be
  // retyped. It is only a convenience: the API verifies the code against the
  // address, so a tampered value fails rather than resetting someone else.
  const email = first((await searchParams).email) ?? "";
  return <ResetPasswordForm initialEmail={email} />;
}
