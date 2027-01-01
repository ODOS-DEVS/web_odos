"use client";

import { LabelledField } from "@/components/vendor/labelled-field";
import { CedisInput } from "@/components/vendor/cedis-input";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader, StickyActionBar } from "@/components/vendor/vendor-ui";
import { inputClass } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/libs/cn";
import { ImageManager, type GallerySlot } from "./image-manager";
import { useCategories } from "@/hooks/use-catalog";
import {
  useCreateVendorProduct,
  useDeleteVendorProduct,
  useSaveVendorProduct,
  useSetVendorProductStatus,
} from "@/hooks/use-vendor";
import {
  VENDOR_PRODUCT_STATUS_LABELS,
  canHideVendorProduct,
  canRepublishVendorProduct,
} from "@/libs/vendor-orders";
import { ChoiceCard } from "@/components/checkout/choice-card";
import type { PackageSize, VendorProduct } from "@/types/vendor";
import { newIdempotencyKey } from "@/libs/confirm-create";

/**
 * Prices are whole cedis end to end: the API types them as `int` and parses with a bare `int()`,
 * which raises on "85.50". The input therefore refuses anything but digits rather than letting a
 * vendor type an amount the save would reject. (Mobile's own form does allow it, and fails.)
 */
const digitsOnly = (value: string) => value.replace(/[^0-9]/g, "");

const splitLines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const splitList = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const PACKAGE_SIZES: { value: PackageSize; title: string; description: string }[] = [
  { value: "small", title: "Small", description: "Fits in a backpack" },
  { value: "medium", title: "Medium", description: "Fits a delivery box" },
  { value: "large", title: "Large", description: "Needs a car or van" },
];

type Draft = {
  name: string;
  description: string;
  category: string;
  categorySlug: string;
  subcategory: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  colorOptions: string;
  sizeOptions: string;
  specifications: string;
  isReturnable: boolean;
  packageSize: PackageSize;
  isNegotiable: boolean;
  minAcceptablePrice: string;
  negotiationMaxQuantity: string;
  negotiationNote: string;
};

const EMPTY: Draft = {
  name: "",
  description: "",
  category: "",
  categorySlug: "",
  subcategory: "",
  price: "",
  compareAtPrice: "",
  stock: "",
  colorOptions: "",
  sizeOptions: "",
  specifications: "",
  isReturnable: true,
  packageSize: "small",
  isNegotiable: false,
  minAcceptablePrice: "",
  negotiationMaxQuantity: "",
  negotiationNote: "",
};

function toDraft(p: VendorProduct): Draft {
  return {
    name: p.name,
    description: p.description,
    category: p.category,
    categorySlug: p.categorySlug ?? "",
    subcategory: p.subcategory ?? "",
    price: String(p.price),
    compareAtPrice: p.compareAtPrice !== null ? String(p.compareAtPrice) : "",
    stock: String(p.stock),
    colorOptions: p.colorOptions.join(", "),
    sizeOptions: p.sizeOptions.join(", "),
    specifications: p.specifications.join("\n"),
    isReturnable: p.isReturnable,
    packageSize: p.packageSize,
    isNegotiable: p.isNegotiable,
    minAcceptablePrice: p.minAcceptablePrice !== null ? String(p.minAcceptablePrice) : "",
    negotiationMaxQuantity: p.negotiationMaxQuantity !== null ? String(p.negotiationMaxQuantity) : "",
    negotiationNote: p.negotiationNote ?? "",
  };
}

/** Label text names only the control; the hint is its description (UX-018). */
const Labelled = LabelledField;


/**
 * Publish / hide, on the narrow `/status` endpoint rather than the whole-record write.
 *
 * The API gates both directions — hiding needs the product live or out of stock, republishing
 * needs it hidden/out-of-stock *and* in stock — so the button explains itself when neither is
 * available rather than offering a call that comes back 400.
 */
function VisibilityControl({ product }: { product: VendorProduct }) {
  const setStatus = useSetVendorProductStatus();
  const canHide = canHideVendorProduct(product.status);
  const canRepublish = canRepublishVendorProduct(product.status, product.stock);

  const apply = (status: "active" | "hidden") =>
    setStatus.mutate(
      { productId: product.id, status },
      {
        onSuccess: () => toast.success(status === "hidden" ? "Product hidden" : "Product republished"),
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't change visibility."),
      },
    );

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">Visibility</p>
      <div className="flex items-center gap-2">
        <Badge tone={product.status === "active" ? "success" : product.status === "pending" ? "warning" : "neutral"}>
          {VENDOR_PRODUCT_STATUS_LABELS[product.status]}
        </Badge>
      </div>
      {canHide && (
        <Button type="button" variant="outline" size="sm" className="mt-2 w-full" disabled={setStatus.isPending} onClick={() => apply("hidden")}>
          <EyeOff className="size-4" aria-hidden />
          Hide from storefront
        </Button>
      )}
      {canRepublish && (
        <Button type="button" variant="outline" size="sm" className="mt-2 w-full" disabled={setStatus.isPending} onClick={() => apply("active")}>
          <Eye className="size-4" aria-hidden />
          Republish
        </Button>
      )}
      {!canHide && !canRepublish && (
        <p className="mt-1.5 text-xs text-muted">
          {product.status === "pending"
            ? "ODOS is reviewing this product. It goes live once approved — every edit sends it back for review."
            : product.status === "suspended"
              ? "Suspended by ODOS. Contact support to resolve it."
              : "Add stock and this product goes back on sale."}
        </p>
      )}
    </div>
  );
}

/** Create and edit share this form: the only differences are the gallery and the delete action. */
export function ProductForm({ product }: { product?: VendorProduct }) {
  const router = useRouter();
  const editing = Boolean(product);

  const [draft, setDraft] = useState<Draft>(product ? toDraft(product) : EMPTY);
  const [slots, setSlots] = useState<GallerySlot[]>(
    () => (product?.imageUrls ?? []).map((url) => ({ kind: "saved", url }) as GallerySlot),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A validation problem with one field, shown under that field. */
  const [fieldError, setFieldError] = useState<{ field: keyof Draft; message: string } | null>(null);

  const { data: categories } = useCategories();
  const create = useCreateVendorProduct();
  // One key for this form, reused if the seller presses Add again after a
  // failure, so a product the server did save comes back instead of a copy (UX-015).
  const [createKey] = useState(newIdempotencyKey);
  const save = useSaveVendorProduct();
  const remove = useDeleteVendorProduct();

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const subcategories = useMemo(
    () => categories?.find((c) => c.name === draft.category)?.subcategories ?? [],
    [categories, draft.category],
  );

  const pending = create.isPending || save.isPending;

  /** Props that tie a control to its inline validation message. */
  const fieldProps = (field: keyof Draft) => ({
    id: `product-${field}`,
    "aria-invalid": fieldError?.field === field ? true : undefined,
    "aria-errormessage": fieldError?.field === field ? `product-${field}-error` : undefined,
  });
  const renderFieldError = (field: keyof Draft) =>
    fieldError?.field === field ? (
      <p id={`product-${field}-error`} role="alert" className="mt-1.5 text-sm text-danger">
        {fieldError.message}
      </p>
    ) : null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldError(null);

    const fail = (field: keyof Draft, message: string) => {
      setFieldError({ field, message });
      // Put the seller on the field that needs fixing — on a phone it is often off screen.
      if (typeof document !== "undefined") document.getElementById(`product-${field}`)?.focus();
    };

    if (!draft.name.trim()) return fail("name", "Give the product a name.");
    if (!draft.description.trim()) return fail("description", "A description is required by the catalogue.");
    if (!draft.category.trim()) return fail("category", "Choose a category so shoppers can find it.");
    if (!draft.price) return fail("price", "Set a price.");

    const compareAt = draft.compareAtPrice ? Number(draft.compareAtPrice) : null;
    if (compareAt !== null && compareAt <= Number(draft.price)) {
      return fail("compareAtPrice", "The compare-at price has to be higher than the price for a discount to show.");
    }

    const shared = {
      name: draft.name,
      description: draft.description,
      category: draft.category,
      categorySlug: draft.categorySlug || null,
      subcategory: draft.subcategory || null,
      price: Number(draft.price),
      compareAtPrice: compareAt,
      stock: Number(draft.stock || 0),
      colorOptions: splitList(draft.colorOptions),
      sizeOptions: splitList(draft.sizeOptions),
      specifications: splitLines(draft.specifications),
      isReturnable: draft.isReturnable,
      packageSize: draft.packageSize,
      isNegotiable: draft.isNegotiable,
      minAcceptablePrice: draft.minAcceptablePrice ? Number(draft.minAcceptablePrice) : null,
      negotiationMaxQuantity: draft.negotiationMaxQuantity ? Number(draft.negotiationMaxQuantity) : null,
      negotiationNote: draft.negotiationNote.trim() || null,
    };

    if (product) {
      save.mutate(
        {
          product,
          changes: {
            ...shared,
            // Order is the cover: the API sets image_url to the first entry.
            imageUrls: slots.filter((s) => s.kind === "saved").map((s) => s.url),
            newImages: slots.flatMap((s) => (s.kind === "new" ? [s.file] : [])),
          },
        },
        {
          onSuccess: () => {
            toast.success(`${draft.name} saved`);
            router.push("/seller/products");
          },
          onError: (e) => setError(e instanceof Error ? e.message : "We couldn't save this product."),
        },
      );
      return;
    }

    create.mutate(
      { ...shared, images: slots.flatMap((s) => (s.kind === "new" ? [s.file] : [])), idempotencyKey: createKey },
      {
        onSuccess: () => {
          toast.success(`${draft.name} added to your catalogue`);
          router.push("/seller/products");
        },
        onError: (e) => setError(e instanceof Error ? e.message : "We couldn't add this product."),
      },
    );
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel>
            <PanelHeader title="Basics" />
            <div className="space-y-4 p-4 sm:p-5">
              <div>
                <Labelled label="Product name">
                  <input {...fieldProps("name")} className={inputClass} value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={255} required />
                </Labelled>
                {renderFieldError("name")}
              </div>
              <div>
              <Labelled label="Description" hint="Up to 1000 characters. Shoppers see this on the product page.">
                <textarea
                  {...fieldProps("description")}
                  className={cn(inputClass, "h-32 resize-y py-3")}
                  value={draft.description}
                  onChange={(e) => set("description", e.target.value)}
                  maxLength={1000}
                  required
                />
              </Labelled>
              {renderFieldError("description")}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                <Labelled label="Category">
                  <select
                    {...fieldProps("category")}
                    className={inputClass}
                    value={draft.category}
                    onChange={(e) => {
                      const match = categories?.find((c) => c.name === e.target.value);
                      setDraft((d) => ({ ...d, category: e.target.value, categorySlug: match?.slug ?? "", subcategory: "" }));
                    }}
                    required
                  >
                    <option value="">Choose a category</option>
                    {categories?.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Labelled>
                {renderFieldError("category")}
                </div>
                <Labelled label="Subcategory">
                  <select
                    className={inputClass}
                    value={draft.subcategory}
                    onChange={(e) => set("subcategory", e.target.value)}
                    disabled={!subcategories.length}
                  >
                    <option value="">{subcategories.length ? "None" : "Pick a category first"}</option>
                    {subcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </Labelled>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Photos" />
            <div className="p-4 sm:p-5">
              <ImageManager slots={slots} onChange={setSlots} disabled={pending} />
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Variations and details" />
            <div className="space-y-4 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Labelled label="Colours" hint="Comma separated, e.g. Black, Cream, Navy">
                  <input className={inputClass} value={draft.colorOptions} onChange={(e) => set("colorOptions", e.target.value)} maxLength={255} />
                </Labelled>
                <Labelled label="Sizes" hint="Comma separated, e.g. S, M, L">
                  <input className={inputClass} value={draft.sizeOptions} onChange={(e) => set("sizeOptions", e.target.value)} maxLength={255} />
                </Labelled>
              </div>
              <Labelled label="Specifications" hint="One per line.">
                <textarea
                  className={cn(inputClass, "h-24 resize-y py-3")}
                  value={draft.specifications}
                  onChange={(e) => set("specifications", e.target.value)}
                  maxLength={3000}
                />
              </Labelled>
              <Labelled label="Package size" hint="Once packed, for the rider. Large adds GH₵10 to the shopper's delivery.">
                {PACKAGE_SIZES.map((size) => (
                  <ChoiceCard
                    key={size.value}
                    name="package-size"
                    value={size.value}
                    checked={draft.packageSize === size.value}
                    onChange={() => set("packageSize", size.value)}
                    title={size.title}
                    description={size.description}
                    className="not-first:mt-2.5"
                  />
                ))}
              </Labelled>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={draft.isReturnable}
                  onChange={(e) => set("isReturnable", e.target.checked)}
                  className="size-5 shrink-0 accent-[var(--accent)] sm:size-4"
                />
                Customers can return this product
              </label>

              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={draft.isNegotiable}
                  onChange={(e) => set("isNegotiable", e.target.checked)}
                  className="size-5 shrink-0 accent-[var(--accent)] sm:size-4"
                />
                Shoppers can make me an offer on this product
              </label>

              {/* Only shown once negotiation is on: a floor and a cap mean nothing on a
                  product that accepts no offers. */}
              {draft.isNegotiable && (
                <div className="space-y-4 rounded-xl border border-line p-4">
                  <Labelled
                    label="Lowest price you would accept"
                    hint="Private — never shown to shoppers, and never mentioned when an offer is too low. Leave blank to judge every offer yourself."
                  >
                    <CedisInput
                      className={inputClass}
                      placeholder="e.g. 400"
                      value={draft.minAcceptablePrice}
                      onChange={(v) => set("minAcceptablePrice", v)}
                    />
                  </Labelled>
                  <Labelled
                    label="Most units per agreement"
                    hint="Blank means your stock decides."
                  >
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      placeholder="e.g. 3"
                      value={draft.negotiationMaxQuantity}
                      onChange={(e) => set("negotiationMaxQuantity", e.target.value.replace(/[^0-9]/g, ""))}
                    />
                  </Labelled>
                  <Labelled label="Note to shoppers" hint="Shown publicly beside the offer button.">
                    <input
                      className={inputClass}
                      maxLength={255}
                      placeholder="e.g. Bulk orders welcome"
                      value={draft.negotiationNote}
                      onChange={(e) => set("negotiationNote", e.target.value)}
                    />
                  </Labelled>
                  {draft.price && draft.minAcceptablePrice &&
                    Number(draft.minAcceptablePrice) >= Number(draft.price) && (
                      <p className="text-xs text-danger">
                        Your minimum is at or above the listed price, so no offer could ever clear it.
                      </p>
                    )}
                </div>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Pricing and stock" />
            <div className="space-y-4 p-4 sm:p-5">
              <div>
                <Labelled label="Price (GH₵)" hint="Up to two decimal places, e.g. 150.50.">
                  <CedisInput
                    {...fieldProps("price")}
                    className={inputClass}
                    value={draft.price}
                    onChange={(v) => set("price", v)}
                    required
                  />
                </Labelled>
                {renderFieldError("price")}
              </div>
              <div>
                <Labelled label="Compare-at price (GH₵)" hint="Optional. Shows as a struck-through was-price.">
                  <CedisInput
                    {...fieldProps("compareAtPrice")}
                    className={inputClass}
                    value={draft.compareAtPrice}
                    onChange={(v) => set("compareAtPrice", v)}
                  />
                </Labelled>
                {renderFieldError("compareAtPrice")}
              </div>
              <Labelled label="Stock on hand">
                <input
                  className={inputClass}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={draft.stock}
                  onChange={(e) => set("stock", digitsOnly(e.target.value))}
                />
              </Labelled>
              {editing && product && <VisibilityControl product={product} />}
            </div>
          </Panel>

          {error && (
            <p role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-danger">
              {error}
            </p>
          )}

          {/* Desktop: the actions sit under pricing. Below lg the form is one
              column, so they move to the sticky bar at the end of the form. */}
          <div className="hidden flex-col gap-2 lg:flex">
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Saving…" : editing ? "Save changes" : "Add product"}
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={() => router.push("/seller/products")} disabled={pending}>
              Cancel
            </Button>
            {editing && (
              <Button type="button" variant="ghost" size="lg" className="text-danger" onClick={() => setConfirmingDelete(true)} disabled={pending}>
                <Trash2 className="size-4" aria-hidden />
                Delete product
              </Button>
            )}
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {pending ? "Saving product…" : ""}
      </p>

      <ConfirmDialog
        open={confirmingDelete}
        onCancel={() => setConfirmingDelete(false)}
        title={`Delete ${product?.name ?? "this product"}?`}
        description="It is removed from your catalogue and the storefront. This cannot be undone."
        confirmLabel="Delete product"
        pending={remove.isPending}
        onConfirm={() => {
          if (!product) return;
          remove.mutate(product.id, {
            onSuccess: () => {
              toast.success(`${product.name} deleted`);
              router.push("/seller/products");
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't delete this product."),
            onSettled: () => setConfirmingDelete(false),
          });
        }}
      />

      <StickyActionBar className="lg:hidden">
        {editing && (
          <Button
            type="button"
            variant="ghost"
            className="mr-auto px-3 text-danger"
            onClick={() => setConfirmingDelete(true)}
            disabled={pending}
            aria-label="Delete product"
          >
            <Trash2 className="size-4" aria-hidden />
            <span className="hidden sm:inline">Delete product</span>
          </Button>
        )}
        <Button type="button" variant="outline" onClick={() => router.push("/seller/products")} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending} className="flex-1 sm:flex-none">
          {pending ? "Saving…" : editing ? "Save changes" : "Add product"}
        </Button>
      </StickyActionBar>
    </form>
  );
}
