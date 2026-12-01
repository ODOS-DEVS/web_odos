import type { Metadata } from "next";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";
import { first, safeNext } from "@/libs/url";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const params = await searchParams;
  return (
    <VerifyEmailForm
      email={first(params.email) ?? ""}
      phone={first(params.phone) ?? ""}
      next={safeNext(first(params.next))}
    />
  );
}
