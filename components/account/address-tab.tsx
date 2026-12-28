"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { RegionCitySelect } from "@/components/ui/region-city-select";
import { LocationPicker, type PickedLocation } from "@/components/ui/location-picker";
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

function AddressForm({ initial, onCancel, onDone }: { initial?: SavedAddress; onCancel: () => void; onDone: (draft: Draft) => void }) {
  const [draft, setDraft] = useState<Draft>(initial ?? EMPTY_DRAFT);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  // The confirmed pin, if there is one. Editing an address restores it so the
  // map shows where they already chose rather than starting blank.
  const [pin, setPin] = useState<PickedLocation | null>(
    initial?.latitude != null && initial?.longitude != null
      ? {
          latitude: initial.latitude,
          longitude: initial.longitude,
          formattedAddress: initial.formattedAddress,
          placeId: initial.placeId,
          suggested: { area: null, city: null, region: null, street: null },
        }
      : null,
  );

  /**
   * Fill in blanks from the matched place — and only blanks.
   *
   * Overwriting what someone typed with a geocoder's idea of their address is
   * the failure the brief calls out: both can be right and they are often not
   * the same, and the person who lives there is the better source.
   */
  const applySuggestion = (suggested: PickedLocation["suggested"]) => {
    setDraft((current) => ({
      ...current,
      street: current.street.trim() || suggested.street || current.street,
      area: (current.area ?? "").trim() || suggested.area || current.area,
      city: current.city.trim() || suggested.city || current.city,
      region: current.region.trim() || suggested.region || current.region,
    }));
    toast.success("Filled in what was blank — anything you typed was kept");
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onDone({
      ...draft,
      label: draft.label.trim() || "Address",
      fullName: draft.fullName.trim(),
      phone: draft.phone.trim(),
      street: draft.street.trim(),
      city: draft.city.trim(),
      area: (draft.area ?? "").trim() || null,
      houseNumber: (draft.houseNumber ?? "").trim() || null,
      landmark: (draft.landmark ?? "").trim() || null,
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="address-label" label="Label" placeholder="Home, Office…" autoComplete="off" value={draft.label} onChange={(e) => set("label", e.target.value)} />
        <Field id="address-name" label="Full name" autoComplete="name" required value={draft.fullName} onChange={(e) => set("fullName", e.target.value)} />
        <Field id="address-phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" required value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
        <Field id="address-street" label="Street address" autoComplete="address-line1" required value={draft.street} onChange={(e) => set("street", e.target.value)} className="sm:col-span-2" />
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
          label="Area or neighbourhood"
          hint="Optional"
          placeholder="eg. East Legon"
          value={draft.area ?? ""}
          onChange={(e) => set("area", e.target.value)}
        />
        <Field
          id="address-house"
          label="House or building number"
          hint="Optional"
          placeholder="eg. 12B"
          autoComplete="address-line2"
          value={draft.houseNumber ?? ""}
          onChange={(e) => set("houseNumber", e.target.value)}
        />
        <Field
          id="address-landmark"
          label="Landmark"
          hint="How a rider will actually find you"
          placeholder="eg. Opposite the filling station"
          value={draft.landmark ?? ""}
          onChange={(e) => set("landmark", e.target.value)}
          className="sm:col-span-2"
        />
        <Field
          id="address-gps"
          label="GhanaPost GPS"
          hint="Optional"
          placeholder="eg. GA-143-2301"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={draft.gpsCode ?? ""}
          onChange={(e) => set("gpsCode", e.target.value)}
        />
        <Field
          id="address-instructions"
          label="Delivery instructions"
          hint="Optional"
          placeholder="eg. Call on arrival, blue gate"
          value={draft.deliveryInstructions ?? ""}
          onChange={(e) => set("deliveryInstructions", e.target.value)}
          className="sm:col-span-2"
        />
      </div>

      <div className="mt-5 border-t border-line pt-5">
        <LocationPicker value={pin} onChange={setPin} onApplySuggestion={applySuggestion} />
      </div>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <Button type="submit" variant="accent" className="w-full sm:w-auto">
          Save address
        </Button>
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function AddressRow({ address, onEdit }: { address: SavedAddress; onEdit: () => void }) {
  const { remove, setDefault } = useAddresses();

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
          {[address.houseNumber, address.street, address.area, address.city, address.region]
            .filter(Boolean)
            .join(", ")}
        </p>
        {address.landmark && (
          <p className="mt-0.5 text-sm text-muted">{address.landmark}</p>
        )}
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
          onClick={() =>
            remove(address.id, {
              onSuccess: () => toast.success("Address removed"),
              onError: () => toast.error("We couldn't remove that address"),
            })
          }
          aria-label={`Remove ${address.label}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted hover:text-danger"
        >
          <Trash2 className="size-3.5" aria-hidden />
          Remove
        </button>
      </div>
    </div>
  );
}

export function AddressTab() {
  const { addresses, add, update } = useAddresses();
  // "new" for the add form, an address id for editing that address — one param survives a refresh.
  const [formParam, setFormParam] = useQueryParam("address");
  const adding = formParam === "new";
  const editingId = adding ? null : formParam;
  const setAdding = (next: boolean) => setFormParam(next ? "new" : null);
  const setEditingId = (id: string | null) => setFormParam(id);

  const editing = addresses.find((a) => a.id === editingId);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {addresses.map((address) =>
        editingId === address.id ? (
          <AddressForm
            key={address.id}
            initial={editing}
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
