"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { CalendarClock, Camera, Eye, EyeOff, Pencil, Plus, Tags, Wrench, X } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/field";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { PageHeader, Panel, PanelHeader, SkeletonRows, MetaList } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { groupTrades } from "@/libs/service-categories";
import {
  useCreateService,
  useMyServices,
  useMyService,
  useServiceCategories,
  useEnableServices,
  useServicesEligibility,
  useSetServiceStatus,
  useUpdateService,
} from "@/hooks/use-services";
import type { ServiceDetail, ServiceSummary } from "@/types/services";
import { AvailabilityEditor } from "./availability-editor";
import { ProviderApplicationForm } from "./provider-application-form";
import { ServiceMenuEditor } from "./service-menu-editor";
import { editTriggersReview } from "@/libs/service-review";
import { ServicePhotosEditor } from "./service-photos-editor";
import { ProviderStatusBanner } from "./provider-status-banner";
import { newIdempotencyKey } from "@/libs/confirm-create";
import { cancellationTermsText } from "@/libs/booking-terms";

const STATUS_TONE: Record<string, BadgeTone> = {
  published: "success",
  active: "success",
  draft: "neutral",
  pending: "warning",
  suspended: "danger",
};

/** Where a listing is in its lifecycle, in the provider's words. */
const LISTING_LABEL: Record<string, string> = {
  draft: "Draft",
  pending_review: "In review",
  active: "Live",
  paused: "Paused",
  archived: "Archived",
  rejected: "Needs changes",
};

const LISTING_TONE: Record<string, BadgeTone> = {
  draft: "neutral",
  pending_review: "warning",
  active: "success",
  paused: "neutral",
  archived: "neutral",
  rejected: "danger",
};

/** Only the two the API accepts for pricing a service listing. */
/**
 * How a provider charges, in the shapes this market actually uses.
 *
 * The API has understood six models since it was written; the form offered
 * three, and the three it left out are the ones most trades here need.
 * `package` is the common case — a braider has a menu, not a rate — and
 * `consultation` covers the "let me come and look first" that is how almost
 * all building, AC and generator work is priced.
 *
 * Hourly stays, because tutors and consultants do use it, but it is no
 * longer presented as one of only three options.
 */
const PRICING_MODELS = [
  { value: "package", label: "A price for each package", hint: "You list what you offer and what each includes" },
  { value: "fixed", label: "One fixed price", hint: "The same price every time" },
  { value: "starting_at", label: "From a starting price", hint: "Shown as “From GH₵200”" },
  { value: "consultation", label: "I'll quote after I see the job", hint: "Free first visit, price agreed after" },
  { value: "quote", label: "Price on request", hint: "No price shown until you quote" },
  { value: "hourly", label: "By the hour", hint: "For tutoring and consulting" },
];

/** Models that carry no up-front figure, so the price field is meaningless. */
const PRICELESS_MODELS = new Set(["quote", "consultation", "package"]);

/**
 * Escrow or nothing. `upfront` means the customer pays in full and ODOS holds it until the work
 * is confirmed; `free` is for consultations and quote-first work. There is no pay-on-completion
 * option — that was removed when escrow landed, and the API rejects it.
 */
const PAYMENT_TIMINGS = [
  { value: "upfront", label: "Customer pays upfront, ODOS holds it until confirmed" },
  { value: "free", label: "No charge at booking (consultation or quote first)" },
];

const BOOKING_TYPES = [
  { value: "request", label: "Customer requests, I accept" },
  { value: "instant", label: "Customers book a slot instantly" },
];

/**
 * A listing row's action buttons: a two-column grid of 44px outlined buttons
 * on phones (the fifth, lifecycle, one fills the last cell), quiet ghost
 * buttons in a row from `sm`.
 */
const rowAction =
  "h-11 justify-start border border-line px-3 last:odd:col-span-2 sm:h-9 sm:justify-center sm:border-0 sm:px-3.5";

const splitList = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const digitsOnly = (value: string) => value.replace(/[^0-9.]/g, "");

/**
 * The editors open above the list. On a phone the row whose button opened one
 * can be several screens further down, so the editor is scrolled into view
 * when it appears — otherwise "Pricing" looks like it did nothing.
 */
function RevealOnOpen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);
  return (
    <div ref={ref} className="scroll-mt-20">
      {children}
    </div>
  );
}

type FieldKey = "title" | "price" | "cancel";

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="mt-1.5 block text-xs text-danger">
      {message}
    </span>
  );
}

function ServiceForm({
  service,
  detail,
  onDone,
}: {
  service?: ServiceSummary;
  /** The full record, already loaded by the caller. Absent when creating. */
  detail?: ServiceDetail;
  onDone: () => void;
}) {
  const categories = useServiceCategories();
  const categoryGroups = useMemo(() => groupTrades(categories.data ?? []), [categories.data]);
  const create = useCreateService();
  // One key for this form, reused if the seller presses Create again after a
  // failure, so a create the server did save comes back instead of a copy (UX-015).
  const [createKey] = useState(newIdempotencyKey);
  const update = useUpdateService();
  const editing = Boolean(service);

  // Initialised from the full record rather than patched into shape after
  // it arrives. The list returns summaries, which carry no description,
  // payment timing or coverage -- prefilling from one meant the edit form
  // opened those blank and then saved them blank, wiping a description
  // because someone fixed a title. The caller holds the form back until
  // `detail` is here, so there is one source and no second pass.
  const [form, setForm] = useState({
    title: detail?.title ?? service?.title ?? "",
    summary: detail?.summary ?? service?.summary ?? "",
    description: detail?.description ?? "",
    categoryId: detail?.categoryId ?? service?.categoryId ?? "",
    pricingModel: detail?.pricingModel ?? service?.pricingModel ?? "package",
    bookingType: detail?.bookingType ?? service?.bookingType ?? "request",
    paymentTiming: detail?.paymentTiming || "upfront",
    basePrice: String(detail?.basePrice ?? service?.basePrice ?? ""),
    durationMinutes: String(detail?.durationMinutes ?? service?.durationMinutes ?? ""),
    serviceAreas: (detail?.serviceAreas ?? []).join(", "),
    cancelFreeHours: detail?.cancellationFreeHours != null ? String(detail.cancellationFreeHours) : "",
    cancelFeePercent: detail?.cancellationFeePercent != null ? String(detail.cancellationFeePercent) : "",
  });
  const [error, setError] = useState<string | null>(null);
  // Validation messages sit under the field they are about. On a phone the
  // form runs several screens, and a message at the bottom of it is not where
  // the person is looking.
  const [fieldError, setFieldError] = useState<{ field: FieldKey; message: string } | null>(null);
  const errorFor = (field: FieldKey) => (fieldError?.field === field ? fieldError.message : null);
  const invalid = (field: FieldKey) =>
    fieldError?.field === field
      ? { "aria-invalid": true as const, "aria-describedby": `service-${field}-error` }
      : {};
  // What the listing was when the form opened, to tell the provider before
  // saving whether this edit takes it off the storefront for review (BIZ-016).
  const [initial] = useState(form);
  const sendsToReview = editing && editTriggersReview(service?.status, initial, form);

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (fieldError) setFieldError(null);
  };
  const pending = create.isPending || update.isPending;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldError(null);
    const fail = (field: FieldKey, message: string, focusId: string) => {
      setFieldError({ field, message });
      document.getElementById(focusId)?.focus();
    };
    if (form.title.trim().length < 3) {
      return fail("title", "Give the service a name of at least 3 characters.", "service-title");
    }
    // Only the models that actually carry an up-front figure need one. A
    // package listing is priced by its menu, and a quote or a come-and-see
    // visit has no price yet by definition.
    if (!PRICELESS_MODELS.has(form.pricingModel) && !form.basePrice) {
      return fail("price", "Set a price, or choose a different way of charging.", "service-price");
    }

    // D23: both or neither. Blank = a full refund whenever the customer cancels.
    const freeHours = form.cancelFreeHours === "" ? null : Number(form.cancelFreeHours);
    const feePercent = form.cancelFeePercent === "" ? null : Number(form.cancelFeePercent);
    if ((freeHours === null) !== (feePercent === null)) {
      return fail(
        "cancel",
        "Fill in both cancellation boxes, or leave both empty for a full refund.",
        freeHours === null ? "service-cancel-hours" : "service-cancel-fee",
      );
    }
    if (freeHours !== null && (freeHours < 1 || freeHours > 720)) {
      return fail("cancel", "The free cancellation window is 1 to 720 hours.", "service-cancel-hours");
    }
    if (feePercent !== null && feePercent > 100) {
      return fail("cancel", "The cancellation fee is 0 to 100%.", "service-cancel-fee");
    }

    const payload = {
      cancellationFreeHours: freeHours,
      cancellationFeePercent: feePercent,
      title: form.title.trim(),
      summary: form.summary.trim() || null,
      description: form.description.trim() || null,
      categoryId: form.categoryId || null,
      pricingModel: form.pricingModel,
      bookingType: form.bookingType,
      paymentTiming: form.paymentTiming as "upfront" | "free",
      basePrice: Number(form.basePrice || 0),
      durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : null,
      serviceAreas: splitList(form.serviceAreas),
    };

    const onSuccess = () => {
      toast.success(
        sendsToReview
          ? "Saved — ODOS will review the changes before the service is back on your storefront"
          : editing
            ? "Service updated"
            : "Service created",
      );
      onDone();
    };
    const onError = (e: unknown) => setError(e instanceof Error ? e.message : "We couldn't save that service.");

    if (service) update.mutate({ id: service.id, ...payload }, { onSuccess, onError });
    else create.mutate({ ...payload, idempotencyKey: createKey }, { onSuccess, onError });
  };

  return (
    <Panel>
      <PanelHeader
        title={editing ? `Edit ${service?.title}` : "New service"}
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1 size-11 shrink-0 sm:size-9"
            onClick={onDone}
            aria-label="Close service editor"
          >
            <X className="size-4" aria-hidden />
          </Button>
        }
      />
      <form onSubmit={onSubmit} noValidate className="space-y-4 p-4 sm:p-5">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Service name</span>
          <input
            id="service-title"
            className={cn(inputClass, errorFor("title") && "border-danger")}
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            maxLength={255}
            autoComplete="off"
            required
            {...invalid("title")}
          />
          <FieldError id="service-title-error" message={errorFor("title")} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Short summary</span>
          <input
            className={inputClass}
            value={form.summary}
            onChange={(e) => set("summary", e.target.value)}
            maxLength={300}
            autoComplete="off"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Full description</span>
          <textarea
            className={cn(inputClass, "h-28 resize-y py-3")}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Category</span>
            {/* Grouped, and only the trades are selectable.
                Every category was listed flat, in API order, with two leading
                spaces on the children -- which browsers collapse, so "Home &
                Repairs" and "Plumbers" looked like peers in a list of fifty.
                Picking the group is worse than useless: the discovery page
                counts listings per TRADE, so a listing filed under a group
                appears in no tile at all while its trade reads "0 providers".
                An optgroup is a label, not an option, so it cannot be chosen. */}
            <select className={inputClass} value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Choose a category</option>
              {categoryGroups.map((group) => (
                <optgroup key={group.id} label={group.title}>
                  {group.trades.map((trade) => (
                    <option key={trade.id} value={trade.id}>
                      {trade.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">How it&apos;s priced</span>
            <select className={inputClass} value={form.pricingModel} onChange={(e) => set("pricingModel", e.target.value)}>
              {PRICING_MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted">
              {PRICING_MODELS.find((m) => m.value === form.pricingModel)?.hint}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              {form.pricingModel === "hourly" ? "Hourly rate (GH₵)" : "Price (GH₵)"}
            </span>
            <input
              id="service-price"
              className={cn(inputClass, errorFor("price") && "border-danger")}
              inputMode="decimal"
              autoComplete="off"
              {...invalid("price")}
              value={form.basePrice}
              onChange={(e) => set("basePrice", digitsOnly(e.target.value))}
              disabled={PRICELESS_MODELS.has(form.pricingModel)}
              placeholder={
                form.pricingModel === "package"
                  ? "Set under Pricing"
                  : PRICELESS_MODELS.has(form.pricingModel)
                    ? "Quoted per job"
                    : ""
              }
            />
            <FieldError id="service-price-error" message={errorFor("price")} />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Typical duration (minutes)</span>
            <input
              className={inputClass}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={form.durationMinutes}
              onChange={(e) => set("durationMinutes", e.target.value.replace(/[^0-9]/g, ""))}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">How you get paid</span>
          <select className={inputClass} value={form.paymentTiming} onChange={(e) => set("paymentTiming", e.target.value)}>
            {PAYMENT_TIMINGS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted">
            ODOS releases the money to you once the customer confirms the work, or automatically 48 hours
            after you mark it complete.
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">How customers book</span>
          <select className={inputClass} value={form.bookingType} onChange={(e) => set("bookingType", e.target.value)}>
            {BOOKING_TYPES.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Areas you cover</span>
          <input
            className={inputClass}
            value={form.serviceAreas}
            onChange={(e) => set("serviceAreas", e.target.value)}
            placeholder="Accra, Tema, Legon"
            autoComplete="off"
          />
          <span className="mt-1 block text-xs text-muted">Comma separated.</span>
        </label>

        <fieldset className="min-w-0 rounded-xl border border-line p-3.5 sm:p-4">
          <legend className="px-1 text-sm font-medium">Cancellation terms (optional)</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium">Free to cancel until (hours before)</span>
              <input
                id="service-cancel-hours"
                className={cn(inputClass, errorFor("cancel") && "border-danger")}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                {...invalid("cancel")}
                value={form.cancelFreeHours}
                onChange={(e) => set("cancelFreeHours", e.target.value.replace(/\D/g, "").slice(0, 3))}
                placeholder="24"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium">You keep after that (%)</span>
              <input
                id="service-cancel-fee"
                className={cn(inputClass, errorFor("cancel") && "border-danger")}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                {...invalid("cancel")}
                value={form.cancelFeePercent}
                onChange={(e) => set("cancelFeePercent", e.target.value.replace(/\D/g, "").slice(0, 3))}
                placeholder="50"
              />
            </label>
          </div>
          <FieldError id="service-cancel-error" message={errorFor("cancel")} />
          <p className="mt-2 text-xs text-muted">
            {cancellationTermsText(
              {
                freeHours: form.cancelFreeHours === "" ? null : Number(form.cancelFreeHours),
                feePercent: form.cancelFeePercent === "" ? null : Number(form.cancelFeePercent),
              },
              "customers",
            ) ?? "Leave both empty and customers who cancel always get everything back."}
          </p>
        </fieldset>

        {error && (
          <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
            {error}
          </p>
        )}

        {sendsToReview ? (
          <p role="status" className="rounded-lg bg-warning-soft p-4 text-sm text-foreground">
            Changing the name, summary, description, category or areas you cover sends this service
            back to ODOS for review. It is off your storefront until it is approved again. Price,
            duration and scheduling changes go live straight away.
          </p>
        ) : editing && (service?.status === "active" || service?.status === "paused") ? (
          <p className="text-xs text-muted">
            Price, duration and scheduling changes go live straight away. Changing the name, summary,
            description, category or areas you cover sends the service back for review.
          </p>
        ) : null}

        {/* A long form on a phone: save stays reachable at the bottom of the
            screen. From `sm` it is an ordinary footer row. */}
        <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-0 sm:backdrop-blur-none">
          <Button type="submit" className="grow sm:grow-0" disabled={pending}>
            {pending ? "Saving…" : sendsToReview ? "Save and send for review" : editing ? "Save changes" : "Create service"}
          </Button>
          <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/** Provider-side listing management. */
/**
 * Loads a listing in full before opening the edit form.
 *
 * The form initialises its fields once, from whatever it is handed, so it
 * must not be mounted until the full record exists -- otherwise it opens on
 * a summary that has no description, payment timing or coverage, and saving
 * writes those blanks back over real content.
 */
function EditServiceForm({ service, onDone }: { service: ServiceSummary; onDone: () => void }) {
  const full = useMyService(service.id);

  if (full.isError) {
    return (
      <Panel>
        <PanelHeader title={`Edit ${service.title}`} />
        <div className="p-4 sm:p-5">
          <QueryError
            title="We couldn't open that listing"
            error={full.error}
            onRetry={() => void full.refetch()}
          />
        </div>
      </Panel>
    );
  }

  if (!full.data) {
    return (
      <Panel>
        <PanelHeader title={`Edit ${service.title}`} />
        <p role="status" className="p-4 text-sm text-muted sm:p-5">Loading…</p>
      </Panel>
    );
  }

  return <ServiceForm service={service} detail={full.data} onDone={onDone} />;
}

export function VendorServicesView() {
  const query = useMyServices();
  const setStatus = useSetServiceStatus();
  const eligibility = useServicesEligibility();
  const enable = useEnableServices();
  const [editing, setEditing] = useState<ServiceSummary | null>(null);
  const [creating, setCreating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [pricing, setPricing] = useState<ServiceSummary | null>(null);
  const [photos, setPhotos] = useState<ServiceSummary | null>(null);
  const [scheduling, setScheduling] = useState<ServiceSummary | null>(null);

  // Every provider endpoint answers a store without services switched on with
  // a 403, and this page used to turn that into "the marketplace isn't live on
  // this environment". That was wrong and it was a dead end: the marketplace
  // is live, the shop simply has services off, and nothing anywhere let a
  // vendor turn them on. `eligibility` is the one route that answers instead
  // of refusing, so the two cases can finally be told apart.
  //
  // UX-011: this used to wait for the list query to fail as well. While
  // React Query was still retrying the 403, a product-only shop saw "0 services
  // listed" and an "Add service" button that could only fail. Eligibility
  // alone decides it now.
  if (eligibility.data && !eligibility.data.servicesEnabled) {
    return (
      <div className="space-y-5">
        <PageHeader title="Services" description="List the work you do and take bookings through ODOS." />
        <EmptyState
          icon={<Wrench className="size-10 text-muted" aria-hidden />}
          iconBadge
          title="Start offering services"
          description={
            eligibility.data.hasStore
              ? "Your shop is set up for products. Switch services on to list the work you do and take bookings — your products carry on exactly as they are."
              : "You need a store before you can list services."
          }
          action={
            eligibility.data.hasStore ? (
              <Button
                type="button"
                onClick={() =>
                  enable.mutate(undefined, {
                    onSuccess: () => toast.success("Services are on. Create your first listing."),
                    onError: (error) =>
                      toast.error(
                        error instanceof Error ? error.message : "We couldn't switch services on.",
                      ),
                  })
                }
                disabled={enable.isPending}
              >
                {enable.isPending ? "Switching on…" : "Switch services on"}
              </Button>
            ) : (
              <ButtonLink href="/seller/store">Set up your store</ButtonLink>
            )
          }
        />
      </div>
    );
  }

  // A genuine outage, or eligibility itself failed: do not guess at a reason.
  if (query.isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Services" description="List the work you do and take bookings through ODOS." />
        <QueryError
          title="We couldn't load your services"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const rows = query.data ?? [];
  // The gate, as the server reports it. Drafting is always open; putting a
  // listing in front of customers waits on ODOS approving the provider.
  const canSubmit = eligibility.data?.canSubmitListings ?? false;

  return (
    <div className="space-y-5">
      {eligibility.data && (
        <ProviderStatusBanner state={eligibility.data} onApply={() => setApplying(true)} />
      )}

      {applying && eligibility.data && (
        <RevealOnOpen>
          <ProviderApplicationForm state={eligibility.data} onDone={() => setApplying(false)} />
        </RevealOnOpen>
      )}

      <PageHeader
        title="Services"
        description={
          query.isSuccess ? `${rows.length} service${rows.length === 1 ? "" : "s"} listed.` : "Loading your services…"
        }
        actions={
          query.isSuccess && !creating && !editing ? (
            <Button type="button" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden />
              Add service
            </Button>
          ) : undefined
        }
      />

      {creating && (
        <RevealOnOpen>
          <ServiceForm onDone={() => setCreating(false)} />
        </RevealOnOpen>
      )}
      {editing && (
        <RevealOnOpen key={`edit-${editing.id}`}>
          <EditServiceForm service={editing} onDone={() => setEditing(null)} />
        </RevealOnOpen>
      )}
      {scheduling && (
        <RevealOnOpen key={`hours-${scheduling.id}`}>
          <AvailabilityEditor
            serviceId={scheduling.id}
            title={scheduling.title}
            onDone={() => setScheduling(null)}
          />
        </RevealOnOpen>
      )}
      {pricing && (
        <RevealOnOpen key={`pricing-${pricing.id}`}>
          <ServiceMenuEditor
            serviceId={pricing.id}
            title={pricing.title}
            status={pricing.status}
            onDone={() => setPricing(null)}
          />
        </RevealOnOpen>
      )}
      {photos && (
        <RevealOnOpen key={`photos-${photos.id}`}>
          <ServicePhotosEditor
            serviceId={photos.id}
            title={photos.title}
            status={photos.status}
            onDone={() => setPhotos(null)}
          />
        </RevealOnOpen>
      )}

      {query.isPending ? (
        <SkeletonRows count={3} />
      ) : rows.length === 0 && !creating ? (
        <EmptyState
          icon={<Wrench className="size-10 text-muted" aria-hidden />}
          title="No services listed yet"
          description="Add your first service and customers can find and book it on ODOS."
          action={<Button type="button" onClick={() => setCreating(true)}>Add your first service</Button>}
        />
      ) : (
        <Panel>
          <ul className="divide-y divide-line">
            {rows.map((service) => (
              <li
                key={service.id}
                // The actions used to sit in the same wrapping flex row as the
                // title, competing with it for width -- which is why a listing
                // called "Mobile mechanic — diagnostics and service" truncated
                // on a 1440px screen with half the row empty. They are their
                // own group now, and the title gets what is left.
                className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-4 sm:px-5"
              >
                <Media src={service.imageUrl} name={service.title} sizes="48px" className="size-12 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium break-words sm:truncate">{service.title}</p>
                  <MetaList
                    className="mt-0.5 text-[13px] tabular-nums"
                    items={[
                      service.pricingModel === "quote"
                        ? "Quoted per job"
                        : service.pricingModel === "hourly"
                          ? `${formatMoney(service.basePrice)}/hr`
                          : formatMoney(service.basePrice),
                      service.durationMinutes ? <span className="text-muted">{service.durationMinutes} min</span> : null,
                    ]}
                  />
                  {/* How the listing is actually doing. The row showed a
                      price and nothing else, so "is this one working for me"
                      -- the question a provider opens this page with -- was
                      only answerable by leaving it. */}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                    <span className="tabular-nums">
                      {service.bookingCount > 0
                        ? `${service.bookingCount} booked`
                        : "Not booked yet"}
                    </span>
                    {service.rating !== null && service.reviewCount > 0 && (
                      <span className="tabular-nums">
                        {service.rating.toFixed(1)} from {service.reviewCount} review
                        {service.reviewCount === 1 ? "" : "s"}
                      </span>
                    )}
                    {!service.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotos(service)}
                        className="press -my-1 rounded py-1 font-medium text-warning hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      >
                        Add a photo
                      </button>
                    )}
                  </p>
                </div>
                {/* Lifecycle first: a provider's first question about their own
                    listing is whether customers can see it, and the list used
                    to answer only "instant or by request". */}
                {/* Badges take their own line on a phone. Beside the title
                    they cost it half the row, and "Mobile mech…" tells a
                    provider with several listings nothing about which one. */}
                <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
                  <Badge tone={LISTING_TONE[service.status] ?? "neutral"}>
                    {LISTING_LABEL[service.status] ?? service.status.replace(/_/g, " ")}
                  </Badge>
                  <Badge tone={STATUS_TONE[service.bookingType] ?? "neutral"}>
                    {service.bookingType === "instant" ? "Instant booking" : "By request"}
                  </Badge>
                </div>
                {/* `shrink-0` only once there is room for it. On a phone the
                    actions take their own line and wrap; holding them rigid at
                    every width is 583px of buttons on a 390px screen, which is
                    horizontal scroll on the whole page. */}
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:flex-wrap sm:items-center sm:gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className={rowAction}
                  aria-label={`Edit ${service.title}`}
                  onClick={() => setEditing(service)}
                >
                  <Pencil className="size-3.5" aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className={rowAction}
                  aria-pressed={pricing?.id === service.id}
                  onClick={() => setPricing((current) => (current?.id === service.id ? null : service))}
                >
                  <Tags className="size-3.5" aria-hidden />
                  Pricing
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className={rowAction}
                  aria-pressed={photos?.id === service.id}
                  onClick={() => setPhotos((current) => (current?.id === service.id ? null : service))}
                >
                  <Camera className="size-3.5" aria-hidden />
                  Photos
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className={rowAction}
                  aria-pressed={scheduling?.id === service.id}
                  onClick={() => setScheduling((current) => (current?.id === service.id ? null : service))}
                >
                  <CalendarClock className="size-3.5" aria-hidden />
                  Hours
                </Button>
                {/* ONE lifecycle action, saying what it does.
                    Both of these used to render on every row at once, as two
                    unlabelled eye icons: a live listing offered "Pause" and
                    "Submit for review" side by side, and a sighted provider
                    had to guess which eye was which. Only one transition is
                    ever available, so only one button should be. */}
                {service.status === "active" || service.status === "pending_review" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={rowAction}
                    disabled={setStatus.isPending}
                    onClick={() =>
                      setStatus.mutate(
                        // Only a live listing can be paused (D24): the API
                        // refuses it from anything else, because un-pausing
                        // goes straight to active. Withdrawing a listing that
                        // waits on review takes it back to a draft instead.
                        { id: service.id, status: service.status === "active" ? "paused" : "draft" },
                        {
                          onSuccess: () =>
                            toast.success(
                              service.status === "active"
                                ? "Service paused — it's off your storefront"
                                : "Withdrawn from review — it's a draft again",
                            ),
                          onError: (e) =>
                            toast.error(e instanceof Error ? e.message : "We couldn't change that."),
                        },
                      )
                    }
                  >
                    <EyeOff className="size-3.5" aria-hidden />
                    {service.status === "pending_review" ? "Withdraw" : "Pause"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={rowAction}
                    // The server refuses this until the provider is approved;
                    // disabling it here means the vendor learns that from the
                    // banner above rather than from a rejected request.
                    disabled={setStatus.isPending || !canSubmit}
                    title={
                      canSubmit
                        ? undefined
                        : "ODOS needs to approve you as a service provider first"
                    }
                    onClick={() =>
                      setStatus.mutate(
                        // Providers cannot approve their own listing: the API
                        // accepts pending_review and an admin turns that into
                        // `active`. A paused listing that was approved once
                        // goes straight back to active, server-side.
                        { id: service.id, status: "pending_review" },
                        {
                          onSuccess: () =>
                            toast.success(
                              service.status === "paused"
                                ? "Back on your storefront"
                                : "Sent for review — we'll publish it once it's approved",
                            ),
                          onError: (e) =>
                            toast.error(e instanceof Error ? e.message : "We couldn't change that."),
                        },
                      )
                    }
                  >
                    <Eye className="size-3.5" aria-hidden />
                    {service.status === "paused" ? "Put back live" : "Submit for review"}
                  </Button>
                )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
