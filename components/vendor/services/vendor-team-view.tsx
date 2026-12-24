"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ChipListInput } from "@/components/ui/chip-list-input";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { PageHeader, Panel, PanelHeader, SkeletonRows } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import {
  useCreateTeamMember,
  useProviderTeam,
  useRemoveTeamMember,
  useUpdateTeamMember,
} from "@/hooks/use-services";
import type { TeamMember, TeamMemberInput } from "@/types/services";

const MAX_SPECIALTIES = 10;

const emptyDraft: TeamMemberInput = {
  fullName: "",
  roleTitle: "",
  phoneNumber: "",
  email: "",
  specialties: [],
  isPublic: false,
  isActive: true,
};

function MemberForm({
  initial,
  editing,
  onDone,
}: {
  initial: TeamMemberInput;
  editing: TeamMember | null;
  onDone: () => void;
}) {
  const create = useCreateTeamMember();
  const update = useUpdateTeamMember();
  const [draft, setDraft] = useState<TeamMemberInput>(initial);
  const pending = create.isPending || update.isPending;

  const set = <K extends keyof TeamMemberInput>(key: K, value: TeamMemberInput[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.fullName.trim() || pending) return;

    const done = {
      onSuccess: () => {
        toast.success(editing ? "Saved" : `${draft.fullName.trim()} added to your team`);
        onDone();
      },
      onError: (error: unknown) =>
        toast.error(error instanceof Error ? error.message : "We couldn't save that"),
    };

    if (editing) update.mutate({ id: editing.id, ...draft }, done);
    else create.mutate(draft, done);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5 p-4 sm:p-5">
      <Field
        id="memberName"
        label="Full name *"
        placeholder="eg. Ama Boateng"
        autoComplete="off"
        required
        value={draft.fullName}
        onChange={(e) => set("fullName", e.target.value)}
      />
      <Field
        id="memberRole"
        label="What they do"
        placeholder="eg. Senior stylist"
        value={draft.roleTitle ?? ""}
        onChange={(e) => set("roleTitle", e.target.value)}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="memberPhone"
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="eg. 0241234568"
          hint={<span className="text-muted">For you, never shown to customers.</span>}
          value={draft.phoneNumber ?? ""}
          onChange={(e) => set("phoneNumber", e.target.value)}
        />
        <Field
          id="memberEmail"
          label="Email"
          type="email"
          autoComplete="off"
          placeholder="optional"
          value={draft.email ?? ""}
          onChange={(e) => set("email", e.target.value)}
        />
      </div>

      <ChipListInput
        id="memberSpecialties"
        label="What they're good at"
        hint="Helps you pick the right person for a job."
        placeholder="eg. Braids"
        values={draft.specialties ?? []}
        onChange={(next) => set("specialties", next)}
        max={MAX_SPECIALTIES}
      />

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line p-3">
        <input
          type="checkbox"
          checked={draft.isPublic ?? false}
          onChange={(e) => set("isPublic", e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)] sm:size-4"
        />
        <span className="min-w-0">
          <span className="block text-sm font-medium">Show them on your public profile</span>
          {/* Naming someone publicly is a decision about that person, so it is
              never the default and the consequence is spelled out. */}
          <span className="mt-0.5 block text-xs text-muted">
            Customers will see their name, role and photo — never their phone number or email.
          </span>
        </span>
      </label>

      {editing && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line p-3">
          <input
            type="checkbox"
            checked={draft.isActive ?? true}
            onChange={(e) => set("isActive", e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)] sm:size-4"
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium">Still working here</span>
            <span className="mt-0.5 block text-xs text-muted">
              Turn this off when someone leaves. Past bookings keep their name.
            </span>
          </span>
        </label>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Button type="submit" className="grow sm:grow-0" disabled={pending || !draft.fullName.trim()}>
          {pending ? "Saving…" : editing ? "Save changes" : "Add to team"}
        </Button>
        <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function MemberRow({ member, onEdit }: { member: TeamMember; onEdit: () => void }) {
  const remove = useRemoveTeamMember();
  const [confirming, setConfirming] = useState(false);

  return (
    <li className={cn("flex flex-wrap items-start gap-3 px-4 py-4 sm:flex-nowrap sm:px-5", !member.isActive && "opacity-60")}>
      <Media src={member.avatarUrl} name={member.fullName} sizes="40px" className="size-10 shrink-0 rounded-full" />

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="min-w-0 break-words">{member.fullName}</span>
          {!member.isActive && <Badge tone="neutral">No longer here</Badge>}
          {member.isPublic ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Eye className="size-3.5" aria-hidden />
              On your profile
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <EyeOff className="size-3.5" aria-hidden />
              Private
            </span>
          )}
        </p>
        {member.roleTitle && <p className="mt-0.5 text-xs text-muted">{member.roleTitle}</p>}
        {member.specialties.length > 0 && (
          <p className="mt-1 text-xs break-words text-muted">{member.specialties.join(", ")}</p>
        )}
        {member.phoneNumber && <p className="mt-1 text-xs text-muted">{member.phoneNumber}</p>}
      </div>

      <div className="flex w-full gap-2 sm:w-auto sm:shrink-0 sm:gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-11 grow sm:h-9 sm:grow-0"
          aria-label={`Edit ${member.fullName}`}
          onClick={onEdit}
        >
          <Pencil className="size-3.5" aria-hidden />
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-11 grow sm:h-9 sm:grow-0"
          aria-label={`Remove ${member.fullName}`}
          onClick={() => setConfirming(true)}
          disabled={remove.isPending}
        >
          <Trash2 className="size-3.5" aria-hidden />
          Remove
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        onCancel={() => setConfirming(false)}
        pending={remove.isPending}
        title={`Remove ${member.fullName}?`}
        // The API decides which of these happens; saying both is the honest
        // description of a behaviour that depends on data we do not have here.
        description="If they have bookings against their name, they'll be marked as no longer working here so those bookings still say who did the work. Otherwise they're removed completely."
        confirmLabel="Remove"
        onConfirm={() =>
          remove.mutate(member.id, {
            onSuccess: () => {
              setConfirming(false);
              toast.success(`${member.fullName} removed from your team`);
            },
            onError: (error) => {
              setConfirming(false);
              toast.error(error instanceof Error ? error.message : "We couldn't remove them");
            },
          })
        }
      />
    </li>
  );
}

export function VendorTeamView() {
  const team = useProviderTeam();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);

  // The form opens at the top of the page. On a phone the Edit button that
  // opened it can be several screens down, so bring the form into view.
  const formRef = useRef<HTMLDivElement>(null);
  const formKey = adding ? "new" : (editing?.id ?? null);
  useEffect(() => {
    if (!formKey) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [formKey]);

  const members = team.data ?? [];
  const active = members.filter((member) => member.isActive);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your team"
        description="The people who do the work. Assign them to bookings so you can see who is going where."
        actions={
          !adding &&
          !editing && (
            <Button type="button" size="sm" className="h-11 sm:h-9" onClick={() => setAdding(true)}>
              <UserPlus className="size-4" aria-hidden />
              Add someone
            </Button>
          )
        }
      />

      {(adding || editing) && (
        <div ref={formRef} className="scroll-mt-20">
          <Panel>
            <PanelHeader title={editing ? `Edit ${editing.fullName}` : "Add someone to your team"} />
            <MemberForm
              key={editing?.id ?? "new"}
              editing={editing}
              initial={
                editing
                  ? {
                      fullName: editing.fullName,
                      roleTitle: editing.roleTitle ?? "",
                      phoneNumber: editing.phoneNumber ?? "",
                      email: editing.email ?? "",
                      specialties: editing.specialties,
                      isPublic: editing.isPublic,
                      isActive: editing.isActive,
                    }
                  : emptyDraft
              }
              onDone={() => {
                setAdding(false);
                setEditing(null);
              }}
            />
          </Panel>
        </div>
      )}

      <Panel>
        <PanelHeader
          title="Team members"
          action={
            members.length > 0 ? (
              <span className="text-xs text-muted">
                {active.length} active
                {members.length > active.length ? `, ${members.length - active.length} past` : ""}
              </span>
            ) : undefined
          }
        />

        {team.isPending ? (
          <SkeletonRows />
        ) : team.isError ? (
          <QueryError title="We couldn't load your team" error={team.error} onRetry={() => team.refetch()} />
        ) : members.length === 0 ? (
          <EmptyState
            icon={<Users className="size-10 text-muted" aria-hidden />}
            iconBadge
            title="It's just you so far"
            description="If other people do the work with you, add them here. You can then say who is going to each booking, and show them on your profile if you want to."
            action={
              <Button type="button" onClick={() => setAdding(true)}>
                <UserPlus className="size-4" aria-hidden />
                Add someone
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {members.map((member) => (
              <MemberRow key={member.id} member={member} onEdit={() => setEditing(member)} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
