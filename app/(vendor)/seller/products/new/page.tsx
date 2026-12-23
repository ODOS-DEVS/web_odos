import type { Metadata } from "next";
import { PageHeader } from "@/components/vendor/vendor-ui";
import { ProductForm } from "@/components/vendor/products/product-form";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Add product" description="ODOS checks every new product before it appears on the storefront. Until then it shows as Under review in your product list." />
      <ProductForm />
    </div>
  );
}
