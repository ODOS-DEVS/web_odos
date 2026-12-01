import type { Metadata } from "next";
import { VerifyPhoneStep } from "@/components/auth/verify-phone-step";
import { first, safeNext } from "@/libs/url";

export const metadata: Metadata = { title: "Verify your phone" };

export default async function VerifyPhonePage({ searchParams }: PageProps<"/verify-phone">) {
  const params = await searchParams;
  return <VerifyPhoneStep initialPhone={first(params.phone) ?? ""} next={safeNext(first(params.next))} />;
}
