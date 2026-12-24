"use client";

import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Bike, Plus, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { MetaList, Panel, PanelHeader, SkeletonRows } from "@/components/vendor/vendor-ui";
import { VendorSheet } from "@/components/vendor/vendor-sheet";
import { useInviteRider, useRemoveRider, useRevokeRiderInvite, useVendorRiders } from "@/hooks/use-vendor-store";
import { cn } from "@/libs/cn";
import { formatDate } from "@/libs/format";
import { formatGhanaPhoneDisplay, formatPhoneInput, normalizeGhanaPhone } from "@/libs/phone";
import { riderInitials, riderInviteProblems, vehicleLabel, type RiderInviteProblems } from "@/libs/vendor-delivery";
import type { VendorRider, VendorRiderInvite } from "@/types/vendor";

/** The shop's own fleet: riders who signed up through an invite, and invites still waiting. */
export function VendorRidersPanel() {
  const query = useVendorRiders();
  const revoke = useRevokeRiderInvite();
  const remove = useRemoveRider();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<VendorRider | null>(null);
  const [revoking, setRevoking] = useState<VendorRiderInvite | null>(null);

  const riders = query.data?.riders ?? [];
  const invites = query.data?.invites ?? [];
  const isEmpty = query.isSuccess && riders.length === 0 && invites.length === 0;
  const onlineCount = riders.filter((r) => r.isOnline && r.status === "active").length;

  const inviteButton = (
    <Button type="button" size="sm" variant="outline" onClick={() => setInviteOpen(true)}>
      <Plus className="size-4" aria-hidden />
      Invite a rider
    </Button>
  );

  return (
    <Panel>
      <PanelHeader
        title="Your riders"
        action={query.isSuccess && !isEmpty ? inviteButton : undefined}
      />
      <div className="p-4 sm:p-5">
        {query.isPending ? (
          <SkeletonRows count={3} />
        ) : query.isError ? (
          <QueryError title="We couldn't load your riders" error={query.error} onRetry={() => query.refetch()} />
        ) : isEmpty ? (
          <EmptyState
            className="py-10 sm:py-12"
            icon={<Bike className="size-6 text-muted" aria-hidden />}
            iconBadge
            title="No riders yet"
            description="Invite the people who deliver for you. They sign up in the ODOS Rider app with the phone number you give us, then your orders show up in their app."
            action={
              <Button type="button" onClick={() => setInviteOpen(true)}>
                <Plus className="size-4" aria-hidden />
                Invite a rider
              </Button>
            }
          />
        ) : (
          <div className="space-y-6">
            {riders.length > 0 && (
              <div>
                <p className="text-[13px] text-muted">
                  {onlineCount} of {riders.length} online now
                </p>
                <ul className="mt-1 divide-y divide-line">
                  {riders.map((rider) => (
                    <RiderRow key={rider.courierId} rider={rider} onRemove={() => setRemoving(rider)} />
                  ))}
                </ul>
              </div>
            )}

            {invites.length > 0 && (
              <section aria-labelledby="pending-invites-heading">
                <h4 id="pending-invites-heading" className="text-sm font-semibold">
                  Waiting to sign up
                </h4>
                <p className="mt-0.5 text-[13px] text-muted">
                  These riders become yours once they sign up in the ODOS Rider app with this number.
                </p>
                <ul className="mt-2 divide-y divide-line">
                  {invites.map((invite) => (
                    <li key={invite.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{invite.fullName}</p>
                        <MetaList
                          className="text-[13px] text-muted"
                          items={[formatGhanaPhoneDisplay(invite.phoneNumber), `Invited ${formatDate(invite.createdAt)}`]}
                        />
                      </div>
                      <Button type="button" size="sm" variant="ghost" className="shrink-0" onClick={() => setRevoking(invite)}>
                        Revoke
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>

      <InviteRiderSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />

      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Remove ${removing.fullName}?` : "Remove rider?"}
        description="They stop receiving your orders straight away. Deliveries they are already carrying are not affected. To work with them again, send a new invite."
        confirmLabel="Remove rider"
        pending={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          const name = removing.fullName;
          remove.mutate(removing.courierId, {
            onSuccess: () => toast.success(`${name} has been removed`),
            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't remove this rider."),
            onSettled: () => setRemoving(null),
          });
        }}
      />

      <ConfirmDialog
        open={revoking !== null}
        title="Revoke this invite?"
        description={
          revoking
            ? `${revoking.fullName} won't join your riders if they sign up with ${formatGhanaPhoneDisplay(revoking.phoneNumber)}.`
            : undefined
        }
        confirmLabel="Revoke invite"
        pending={revoke.isPending}
        onCancel={() => setRevoking(null)}
        onConfirm={() => {
          if (!revoking) return;
          revoke.mutate(revoking.id, {
            onSuccess: () => toast.success("Invite revoked"),
            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't revoke this invite."),
            onSettled: () => setRevoking(null),
          });
        }}
      />
    </Panel>
  );
}

function RiderRow({ rider, onRemove }: { rider: VendorRider; onRemove: () => void }) {
  const suspended = rider.status !== "active";
  const online = rider.isOnline && !suspended;
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="relative mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-sm font-semibold" aria-hidden>
        {riderInitials(rider.fullName)}
        <span
          className={cn(
            "absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-surface",
            online ? "bg-success" : "bg-line",
          )}
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-medium">{rider.fullName}</span>
          {suspended ? (
            <Badge tone="warning">Removed</Badge>
          ) : (
            <span className={cn("text-xs", online ? "text-success" : "text-muted")}>{online ? "Online" : "Offline"}</span>
          )}
        </p>
        <MetaList
          className="mt-0.5 text-[13px] text-muted"
          items={[
            rider.plateNumber ? `${vehicleLabel(rider.vehicleType)} · ${rider.plateNumber}` : vehicleLabel(rider.vehicleType),
            `${rider.totalDeliveries} ${rider.totalDeliveries === 1 ? "delivery" : "deliveries"}`,
            rider.rating !== null ? (
              <span className="inline-flex items-center gap-1">
                <Star className="size-3 fill-current" aria-hidden />
                <span className="sr-only">Rating </span>
                {rider.rating.toFixed(1)}
              </span>
            ) : (
              "No ratings yet"
            ),
            formatGhanaPhoneDisplay(rider.phoneNumber),
          ]}
        />
      </div>
      {!suspended && (
        <Button type="button" size="sm" variant="ghost" className="shrink-0" onClick={onRemove} aria-label={`Remove ${rider.fullName}`}>
          Remove
        </Button>
      )}
    </li>
  );
}

function InviteRiderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const invite = useInviteRider();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [problems, setProblems] = useState<RiderInviteProblems>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const formId = useId();
  const nameId = useId();
  const phoneId = useId();

  const close = () => {
    if (invite.isPending) return;
    setFullName("");
    setPhone("");
    setProblems({});
    setServerError(null);
    onClose();
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setServerError(null);
    const found = riderInviteProblems({ fullName, phone });
    setProblems(found);
    if (found.fullName || found.phone) return;
    const name = fullName.trim();
    invite.mutate(
      { fullName: name, phoneNumber: normalizeGhanaPhone(phone) ?? phone },
      {
        onSuccess: () => {
          toast.success(`Invite sent to ${name}`);
          setFullName("");
          setPhone("");
          setProblems({});
          onClose();
        },
        onError: (e) => setServerError(e instanceof Error && e.message ? e.message : "We couldn't send this invite. Try again."),
      },
    );
  };

  return (
    <VendorSheet
      open={open}
      onClose={close}
      size="sm"
      title="Invite a rider"
      description="Add someone who delivers for you. They'll get your orders in the ODOS Rider app."
      footer={
        <>
          <Button type="button" variant="outline" size="lg" className="w-full sm:w-auto" onClick={close} disabled={invite.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            size="lg"
            className="w-full sm:w-auto"
            disabled={invite.isPending}
            aria-busy={invite.isPending || undefined}
          >
            {invite.isPending ? "Sending…" : "Send invite"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Field
          id={nameId}
          label="Full name"
          autoComplete="off"
          value={fullName}
          maxLength={160}
          error={problems.fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Field
          id={phoneId}
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="0541234567"
          value={phone}
          error={problems.phone}
          onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
        />
        <ol className="space-y-2 rounded-lg bg-surface-muted p-3 text-[13px] leading-5 text-foreground/80">
          <li>1. They download the ODOS Rider app.</li>
          <li>2. They sign up with this exact phone number.</li>
          <li>3. Once they confirm the number with the code we text them, they join your riders. No ODOS approval needed.</li>
        </ol>
        <div aria-live="polite">
          {serverError && (
            <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm break-words text-danger">
              {serverError}
            </p>
          )}
        </div>
      </form>
    </VendorSheet>
  );
}
