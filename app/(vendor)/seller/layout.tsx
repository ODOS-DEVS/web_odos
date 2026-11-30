import type { ReactNode } from "react";
import type { Metadata } from "next";
import { VendorSectionGuard } from "@/components/vendor/vendor-section-guard";
import { VendorShell } from "@/components/vendor/vendor-shell";

/**
 * The whole Seller Center is private to one vendor, so nothing under it should ever be indexed.
 * Child pages add their own titles under this one.
 */
export const metadata: Metadata = {
  title: { default: "Seller Center", template: "%s · Seller Center" },
  robots: { index: false, follow: false },
};

export default function SellerLayout({ children }: { children: ReactNode }) {
  return (
    <VendorShell>
      {/* Inside the shell, so a page this business does not run keeps the
          sidebar and a way back rather than replacing the whole workspace. */}
      <VendorSectionGuard>{children}</VendorSectionGuard>
    </VendorShell>
  );
}
