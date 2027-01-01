"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { LandmarkField } from "@/components/ui/landmark-field";
import { PinPicker } from "@/components/delivery/pin-picker";
import { placeLine, realStreet, streetToSend, tidyLandmark } from "@/libs/address-words";
import { matchGhanaRegion } from "@/libs/ghana-locations";
import type { MapPin as Pin } from "@/libs/map-pin";
import { describePoint } from "@/libs/mapbox";
import { useAddresses } from "@/hooks/use-addresses";
import type { AddressInput } from "@/services/account.service";
import type { SavedAddress } from "@/types/account";
import { useQueryParam } from "@/hooks/use-query-param";

type Draft = AddressInput;

const EMPTY_DRAFT: Draft = {
  label: "Home",
  fullName: "",
  phone: "",
  street: "",
  city: "",
  region: "Greater Accra",
  area: "",
  houseNumber: "",
  landmark: "",
  deliveryInstructions: "",
  gpsCode: "",
};

function AddressForm({
  initial,
  saving,
  onCancel,
  onDone,
}: {
  initial?: SavedAddress;
  saving: boolean;
  onCancel: () => void;
  onDone: (draft: Draft) => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial ? { ...initial, street: realStreet(initial) } : EMPTY_DRAFT);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const landmark = tidyLandmark(draft.landmark ?? "");
  const street = draft.street.trim();

  // The words the map had for a pin belong to that pin alone, so a moved one starts without them.
  const [pin, setPin] = useState<(Pin & { formattedAddress?: string | null; placeId?: string | null }) | null>(
    initial?.latitude != null && initial.longitude != null
      ? { latitude: initial.latitude, longitude: initial.longitude, formattedAddress: initial.formattedAddress, placeId: initial.placeId }
      : null,
  );

  /** Fills in the town while it is still blank. Whoever lives there knows better than the map. */
  const movePin = async (next: Pin | null) => {
    setPin(next);
    const found = next && (await describePoint(next.latitude, next.longitude).catch(() => null));
    const region = matchGhanaRegion(found?.region ?? "");
    if (!found || !region) return;
    setDraft((current) =>
      current.city.trim() ? current : { ...current, region, city: found.city ?? "", area: current.area?.trim() || found.area },
    );
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    onDone({
      ...draft,
      label: draft.label.trim() || "Address",
      fullName: draft.fullName.trim(),
      phone: draft.phone.trim(),
      street: streetToSend(draft),
      city: draft.city.trim(),
      area: (draft.area ?? "").trim() || null,
      houseNumber: (draft.houseNumber ?? "").trim() || null,
      landmark: landmark || null,
      deliveryInstructions: (draft.deliveryInstructions ?? "").trim() || null,
      gpsCode: (draft.gpsCode ?? "").trim() || null,
      // Null when there is no pin, which is a perfectly good address.
      latitude: pin?.latitude ?? null,
      longitude: pin?.longitude ?? null,
      formattedAddress: pin?.formattedAddress ?? null,
      placeId: pin?.placeId ?? null,
    });
  };

  return (
    <form onSubmit={onSubmit} aria-label={initial ? `Edit ${initial.label}` : "New address"} className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:col-span-2 sm:p-6">
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <div className="border-b border-line pb-5 sm:col-span-2">
          <PinPicker value={pin} onChange={(next) => void movePin(next)} region={draft.region} city={draft.city} />
        </div>
        <RegionCitySelect
          idPrefix="address"
          required
          cityLabel="City or town"
          region={draft.region}
          city={draft.city}
          onRegionChange={(value) => set("region", value)}
          onCityChange={(value) => set("city", value)}
        />
        <Field
          id="address-area"
          label="Area"
          hint="Optional"
          placeholder="eg. Iron City"
          maxLength={120}
          value={draft.area ?? ""}
          onChange={(e) => set("area", e.target.value)}
          className="sm:col-span-2"
        />
        <LandmarkField
          id="address-landmark"
          required={street.length < 3}
          value={draft.landmark ?? ""}
          onChange={(value) => set("landmark", value)}
          className="sm:col-span-2"
        />
        <Field
          id="address-instructions"
          label="What should the rider look for?"
          hint="Optional"
          placeholder="eg. Blue gate, second house on the left"
          maxLength={280}
          value={draft.deliveryInstructions ?? ""}
          onChange={(e) => set("deliveryInstructions", e.target.value)}
          className="sm:col-span-2"
        />
        <details className="group sm:col-span-2" open={Boolean(initial && (realStreet(initial) || initial.houseNumber || initial.gpsCode))}>
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
            <Plus className="size-4 group-open:rotate-45" aria-hidden />
            Street, house number or GhanaPost
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="address-street" label="Street" hint="Optional" autoComplete="address-line1" maxLength={255} value={draft.street} onChange={(e) => set("street", e.target.value)} className="sm:col-span-2" />
            <Field id="address-house" label="House number" hint="Optional" placeholder="eg. 12B" maxLength={40} value={draft.houseNumber ?? ""} onChange={(e) => set("houseNumber", e.target.value)} />
            <Field
              id="address-gps"
              label="GhanaPost GPS"
              hint="Optional"
              placeholder="eg. GA-143-2301"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={32}
              value={draft.gpsCode ?? ""}
              onChange={(e) => set("gpsCode", e.target.value)}
            />
          </div>
        </details>
        {(landmark || street) && (
          <div className="rounded-lg bg-surface-muted px-4 py-3 sm:col-span-2">
            <p className="text-xs text-muted">The rider will read</p>
            <p className="mt-0.5 text-sm font-medium break-words">{placeLine({ ...draft, landmark })}</p>
          </div>
        )}
        <Field id="address-name" label="Who is it for?" autoComplete="name" required value={draft.fullName} onChange={(e) => set("fullName", e.target.value)} />
        <Field id="address-phone" label="Number the rider can call" type="tel" inputMode="tel" autoComplete="tel" required value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
        <Field id="address-label" label="Name this place" placeholder="Home" autoComplete="off" value={draft.label} onChange={(e) => set("label", e.target.value)} />
      </div>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <Button type="submit" variant="accent" className="w-full sm:w-auto" disabled={saving}>
          {saving ? "Saving…" : "Save address"}
        </Button>
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function AddressRow({ address, onEdit }: { address: SavedAddress; onEdit: () => void }) {
  const { remove, isRemoving, setDefault } = useAddresses();
  const [asking, setAsking] = useState(false);

  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
        <p className="min-w-0 truncate font-semibold">{address.label}</p>
        {address.isDefault && <Badge tone="neutral">Default</Badge>}
      </div>
      
      <div className="mt-4 space-y-1 break-words">
        <p className="text-sm font-medium">{address.fullName}</p>
        <p className="text-sm text-muted">
          {placeLine(address)}, {address.region}
        </p>
        {address.latitude != null && (
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted">
            <MapPin className="size-3.5" aria-hidden />
            Pinned on the map
          </p>
        )}
        <p className="text-sm text-muted tabular-nums">{address.phone}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-2">
        <button type="button" onClick={onEdit} aria-label={`Edit ${address.label}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-foreground underline-offset-2 hover:underline">
          <Pencil className="size-3.5" aria-hidden />
          Edit
        </button>
        {!address.isDefault && (
          <button
            type="button"
            onClick={() =>
              setDefault(address.id, {
                onSuccess: () => toast.success("Default address updated"),
                onError: () => toast.error("We couldn't update your default address"),
              })
            }
            className="inline-flex min-h-11 items-center text-sm font-medium text-foreground underline-offset-2 hover:underline"
          >
            Make default
          </button>
        )}
        <button
          type="button"
          onClick={() => setAsking(true)}
          aria-label={`Remove ${address.label}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted hover:text-danger"
        >
          <Trash2 className="size-3.5" aria-hidden />
          Remove
        </button>
      </div>
      <ConfirmDialog
        open={asking}
        title="Remove this address?"
        description={`${address.label}: ${placeLine(address)}. Orders already on their way still go there.`}
        confirmLabel="Remove address"
        cancelLabel="Keep it"
        pending={isRemoving}
        onCancel={() => setAsking(false)}
        onConfirm={() =>
          remove(address.id, {
            onSuccess: () => toast.success("Address removed"),
            onError: () => {
              setAsking(false);
              toast.error("We couldn't remove that address");
            },
          })
        }
      />
    </div>
  );
}

export function AddressTab() {
  const { addresses, loaded, isError, error, refetch, isSaving, add, update } = useAddresses();
  // "new" for the add form, an address id for editing that address — one param survives a refresh.
  const [formParam, setFormParam] = useQueryParam("address");
  const adding = formParam === "new";
  const editingId = adding ? null : formParam;
  const setAdding = (next: boolean) => setFormParam(next ? "new" : null);
  const setEditingId = (id: string | null) => setFormParam(id);

  const editing = addresses.find((a) => a.id === editingId);

  if (!loaded) {
    return isError ? (
      <QueryError error={error} onRetry={() => refetch()} title="We couldn’t load your addresses" />
    ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading your addresses">
        {[0, 1].map((i) => (
          <div key={i} className="h-52 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {addresses.map((address) =>
        editingId === address.id ? (
          <AddressForm
            key={address.id}
            initial={editing}
            saving={isSaving}
            onCancel={() => setEditingId(null)}
            onDone={(draft) =>
              update(address.id, draft, {
                onSuccess: () => {
                  toast.success("Address updated");
                  setEditingId(null);
                },
                onError: () => toast.error("We couldn't save that address"),
              })
            }
          />
        ) : (
          <AddressRow key={address.id} address={address} onEdit={() => setEditingId(address.id)} />
        ),
      )}

      {adding ? (
        <AddressForm
          saving={isSaving}
          onCancel={() => setAdding(false)}
          onDone={(draft) =>
            add(draft, {
              onSuccess: () => {
                toast.success("Address added");
                setAdding(false);
              },
              onError: () => toast.error("We couldn't save that address"),
            })
          }
        />
      ) : (
        <Button type="button" variant="outline" className="w-full sm:col-span-2 sm:w-auto sm:justify-self-start" onClick={() => setAdding(true)}>
          <Plus className="size-4" aria-hidden />
          Add a new address
        </Button>
      )}
    </div>
  );
}
