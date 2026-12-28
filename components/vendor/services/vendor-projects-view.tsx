"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CalendarCheck, Clock, Eye, EyeOff, Images, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChipListInput } from "@/components/ui/chip-list-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, inputClass } from "@/components/ui/field";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { PageHeader, Panel, PanelHeader, SkeletonRows } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { useMyServices } from "@/hooks/use-services";
import type { ProviderProject, ProviderProjectInput, ServiceSummary } from "@/types/services";
import { MAX_PROJECT_PHOTOS, ProjectPhotosEditor } from "./project-photos-editor";
import {
  useCreateProject,
  useProviderProjects,
  useRemoveProject,
  useUpdateProject,
} from "./use-provider-projects";

/** Server limits, stated up front so a request does not have to fail to teach them. */
const MAX_PROJECTS = 40;
const MAX_TAGS = 8;
const TITLE_MIN = 2;
const TITLE_MAX = 160;
const SUMMARY_MAX = 300;

/** Form state: every text field as a string, so inputs stay controlled. */
type Draft = {
  title: string;
  summary: string;
  description: string;
  location: string;
  completedOn: string;
  durationLabel: string;
  tags: string[];
  /** "" stands for "All my services" (null on the wire). */
  serviceId: string;
  isPublished: boolean;
};

const emptyDraft: Draft = {
  title: "",
  summary: "",
  description: "",
  location: "",
  completedOn: "",
  durationLabel: "",
  tags: [],
  serviceId: "",
  isPublished: true,
};

function draftFrom(project: ProviderProject): Draft {
  return {
    title: project.title,
    summary: project.summary ?? "",
    description: project.description ?? "",
    location: project.location ?? "",
    completedOn: project.completedOn?.slice(0, 10) ?? "",
    durationLabel: project.durationLabel ?? "",
    tags: project.tags,
    serviceId: project.serviceId ?? "",
    isPublished: project.isPublished,
  };
}

const orNull = (value: string) => value.trim() || null;

function toInput(draft: Draft, sortOrder: number): ProviderProjectInput {
  return {
    title: draft.title.trim(),
    summary: orNull(draft.summary),
    description: orNull(draft.description),
    location: orNull(draft.location),
    completedOn: draft.completedOn || null,
    durationLabel: orNull(draft.durationLabel),
    tags: draft.tags,
    serviceId: draft.serviceId || null,
    isPublished: draft.isPublished,
    sortOrder,
  };
}

function formatCompleted(iso: string | null) {
  if (!iso) return null;
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function photoCounts(project: ProviderProject) {
  const count = (kind: string) => project.images.filter((image) => image.kind === kind).length;
  const before = count("before");
  const after = count("after");
  const more = count("gallery");
  const parts: string[] = [];
  if (before || after) parts.push(`${before} before / ${after} after`);
  if (more) parts.push(parts.length ? `${more} more` : `${more} ${more === 1 ? "photo" : "photos"}`);
  return parts.length ? parts.join(", ") : "No photos yet";
}

function ProjectForm({
  editing,
  services,
  nextSortOrder,
  onSaved,
  onCancel,
}: {
  editing: ProviderProject | null;
  services: ServiceSummary[];
  nextSortOrder: number;
  onSaved: (project: ProviderProject, created: boolean) => void;
  onCancel: () => void;
}) {
  const create = useCreateProject();
  const update = useUpdateProject();
  const [draft, setDraft] = useState<Draft>(editing ? draftFrom(editing) : emptyDraft);
  const pending = create.isPending || update.isPending;
  const titleLength = draft.title.trim().length;
  const titleOk = titleLength >= TITLE_MIN && titleLength <= TITLE_MAX;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!titleOk || pending) return;

    const onError = (error: unknown) =>
      toast.error(error instanceof Error ? error.message : "We couldn't save that");

    if (editing) {
      update.mutate(
        { id: editing.id, input: toInput(draft, editing.sortOrder) },
        {
          onSuccess: (project) => {
            toast.success("Saved");
            onSaved(project, false);
          },
          onError,
        },
      );
    } else {
      create.mutate(toInput(draft, nextSortOrder), {
        onSuccess: (project) => {
          toast.success("Project saved — now add its photos");
          onSaved(project, true);
        },
        onError,
      });
    }
  };

  // A service that was archived after the project was linked still has to show
  // as selected, or saving would silently move the project to "All services".
  const linkedMissing =
    draft.serviceId !== "" && !services.some((service) => service.id === draft.serviceId);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field
        id="projectTitle"
        label="Title *"
        placeholder="eg. Full rewiring of a 3-bedroom house in East Legon"
        required
        minLength={TITLE_MIN}
        maxLength={TITLE_MAX}
        autoComplete="off"
        value={draft.title}
        onChange={(e) => set("title", e.target.value)}
      />

      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium">Short summary</span>
          <span id="projectSummaryCount" className="text-xs text-muted tabular-nums">
            {draft.summary.length}/{SUMMARY_MAX}
          </span>
        </span>
        <input
          id="projectSummary"
          className={inputClass}
          placeholder="One line customers see on the card"
          maxLength={SUMMARY_MAX}
          autoComplete="off"
          aria-describedby="projectSummaryCount"
          value={draft.summary}
          onChange={(e) => set("summary", e.target.value)}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">The story</span>
        <textarea
          id="projectDescription"
          className={cn(inputClass, "h-32 resize-y py-3")}
          placeholder="What the customer needed, what you did, and how it turned out."
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
        />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field
          id="projectLocation"
          label="Where"
          placeholder="eg. Tema, Community 25"
          autoComplete="off"
          value={draft.location}
          onChange={(e) => set("location", e.target.value)}
        />
        <Field
          id="projectCompleted"
          label="Finished on"
          type="date"
          value={draft.completedOn}
          onChange={(e) => set("completedOn", e.target.value)}
        />
        <Field
          id="projectDuration"
          label="How long it took"
          placeholder="eg. 3 days"
          autoComplete="off"
          maxLength={60}
          value={draft.durationLabel}
          onChange={(e) => set("durationLabel", e.target.value)}
        />
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Show it on</span>
        <select
          id="projectService"
          className={inputClass}
          value={draft.serviceId}
          onChange={(e) => set("serviceId", e.target.value)}
        >
          <option value="">All my services</option>
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.title}
            </option>
          ))}
          {linkedMissing && <option value={draft.serviceId}>A service you no longer list</option>}
        </select>
        <span className="mt-1.5 block text-xs text-muted">
          Pick one listing if this job only shows off that service.
        </span>
      </label>

      <ChipListInput
        id="projectTags"
        label="Tags"
        hint="Short words customers might look for, like the materials or the kind of job."
        placeholder="eg. Tiling"
        values={draft.tags}
        onChange={(next) => set("tags", next)}
        max={MAX_TAGS}
        maxLength={40}
      />

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line p-3">
        <input
          type="checkbox"
          checked={draft.isPublished}
          onChange={(e) => set("isPublished", e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)] sm:size-4"
        />
        <span className="min-w-0">
          <span className="block text-sm font-medium">Show it to customers</span>
          <span className="mt-0.5 block text-xs text-muted">
            Turn this off to keep working on it privately. Hidden projects never appear on your listings.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Button type="submit" className="grow sm:grow-0" disabled={pending || !titleOk}>
          {pending ? "Saving…" : editing ? "Save changes" : "Save and add photos"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          {editing ? "Done" : "Cancel"}
        </Button>
      </div>
    </form>
  );
}

function ProjectCard({
  project,
  serviceName,
  onEdit,
}: {
  project: ProviderProject;
  serviceName: string;
  onEdit: () => void;
}) {
  const remove = useRemoveProject();
  const [confirming, setConfirming] = useState(false);
  const cover = project.coverUrl ?? project.images[0]?.url ?? null;
  const completed = formatCompleted(project.completedOn);

  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-foreground/25",
        !project.isPublished && "opacity-80",
      )}
    >
      <div className="relative">
        <Media
          src={cover}
          name={project.title}
          sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
          className="aspect-[4/3] w-full"
        />
        <div className="absolute top-2.5 left-2.5">
          {project.isPublished ? (
            <Badge tone="success">
              <Eye className="size-3" aria-hidden />
              Published
            </Badge>
          ) : (
            <Badge tone="neutral">
              <EyeOff className="size-3" aria-hidden />
              Hidden
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="truncate text-xs font-medium text-accent">{serviceName}</p>
        <h4 className="line-clamp-2 text-sm font-semibold break-words">{project.title}</h4>
        {project.summary && <p className="line-clamp-2 text-xs text-muted">{project.summary}</p>}

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          {project.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {project.location}
            </span>
          )}
          {completed && (
            <span className="inline-flex items-center gap-1">
              <CalendarCheck className="size-3.5" aria-hidden />
              {completed}
            </span>
          )}
          {project.durationLabel && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {project.durationLabel}
            </span>
          )}
        </div>

        <p className="mt-auto inline-flex items-center gap-1.5 pt-1 text-xs text-muted">
          <Images className="size-3.5" aria-hidden />
          {photoCounts(project)}
        </p>

        <div className="flex gap-2 border-t border-line pt-3 sm:gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-11 grow sm:h-9 sm:grow-0"
            aria-label={`Edit ${project.title}`}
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
            aria-label={`Delete ${project.title}`}
            onClick={() => setConfirming(true)}
            disabled={remove.isPending}
          >
            <Trash2 className="size-3.5" aria-hidden />
            Delete
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onCancel={() => setConfirming(false)}
        pending={remove.isPending}
        title={`Delete "${project.title}"?`}
        description="The project and all its photos are removed from your listings. This can't be undone."
        confirmLabel="Delete"
        onConfirm={() =>
          remove.mutate(project.id, {
            onSuccess: () => {
              setConfirming(false);
              toast.success("Project deleted");
            },
            onError: (error) => {
              setConfirming(false);
              toast.error(error instanceof Error ? error.message : "We couldn't delete that");
            },
          })
        }
      />
    </li>
  );
}

/**
 * Past work: finished jobs, told with photos, that appear in the gallery on a
 * provider's public service pages. A customer choosing between two providers
 * believes a photo of a finished bathroom far more than a description of one.
 */
export function VendorProjectsView() {
  const projects = useProviderProjects();
  const services = useMyServices();
  const [adding, setAdding] = useState(false);
  // An id, not the object: photo uploads replace the project in the cache and
  // the editor must show the new set without being handed it again.
  const [editingId, setEditingId] = useState<string | null>(null);

  const rows = projects.data ?? [];
  const myServices = services.data ?? [];
  const editing = editingId ? (rows.find((row) => row.id === editingId) ?? null) : null;
  const formOpen = adding || editing !== null;
  const atLimit = rows.length >= MAX_PROJECTS;
  const published = rows.filter((row) => row.isPublished).length;

  const serviceName = (serviceId: string | null) =>
    serviceId === null
      ? "All services"
      : (myServices.find((service) => service.id === serviceId)?.title ?? "One of your services");

  const close = () => {
    setAdding(false);
    setEditingId(null);
  };

  const scrollToTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const startAdding = () => {
    setEditingId(null);
    setAdding(true);
    scrollToTop();
  };

  const addButton = (
    <Button type="button" size="sm" className="h-11 sm:h-9" onClick={startAdding} disabled={atLimit}>
      <Plus className="size-4" aria-hidden />
      Add a project
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Past work"
        description="Finished jobs with their photos. They appear in the gallery on your service pages, so customers can see what you do before they book."
        actions={!formOpen && rows.length > 0 ? addButton : undefined}
      />

      {formOpen && (
        <Panel>
          <PanelHeader
            title={editing ? `Edit ${editing.title}` : "Add a project"}
            action={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-my-1 size-11 shrink-0 sm:size-9"
                onClick={close}
                aria-label="Close project editor"
              >
                <X className="size-4" aria-hidden />
              </Button>
            }
          />
          <div className="grid grid-cols-1 gap-8 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <ProjectForm
              key={editing?.id ?? "new"}
              editing={editing}
              services={myServices}
              nextSortOrder={rows.length}
              onSaved={(project, created) => {
                // A new project stays open so its photos can go straight in.
                if (created) {
                  setAdding(false);
                  setEditingId(project.id);
                } else {
                  close();
                }
              }}
              onCancel={close}
            />
            <div className="min-w-0 border-t border-line pt-6 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-8">
              {editing ? (
                <ProjectPhotosEditor project={editing} />
              ) : (
                <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-line p-6 text-center">
                  <Images className="size-8 text-muted" aria-hidden />
                  <p className="mt-3 text-sm font-medium">Photos come next</p>
                  <p className="mt-1 max-w-xs text-sm text-muted">
                    Save the details first, then add before, after and other photos — up to{" "}
                    {MAX_PROJECT_PHOTOS} per project.
                  </p>
                </div>
              )}
            </div>
          </div>
        </Panel>
      )}

      <Panel>
        <PanelHeader
          title="Your projects"
          action={
            rows.length > 0 ? (
              <span className="shrink-0 text-right text-xs text-muted">
                {published} published
                {rows.length > published ? `, ${rows.length - published} hidden` : ""}
                <span className="ml-3 hidden tabular-nums sm:inline">
                  {rows.length} of {MAX_PROJECTS}
                </span>
              </span>
            ) : undefined
          }
        />

        {projects.isPending ? (
          <SkeletonRows />
        ) : projects.isError ? (
          <QueryError
            title="We couldn't load your projects"
            error={projects.error}
            onRetry={() => projects.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Images className="size-10 text-muted" aria-hidden />}
            iconBadge
            title="Show the work you're proud of"
            description="Customers trust what they can see. Add a few finished jobs, with before and after photos if you have them, and they'll appear in the gallery on your service pages."
            action={!formOpen ? addButton : undefined}
          />
        ) : (
          <>
            {atLimit && (
              <p role="status" className="mx-4 mt-4 rounded-lg bg-warning-soft sm:mx-5 sm:mt-5 p-3 text-sm text-foreground">
                You&apos;ve reached {MAX_PROJECTS} projects. Delete one to add another.
              </p>
            )}
            <ul className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
              {rows.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  serviceName={serviceName(project.serviceId)}
                  onEdit={() => {
                    setAdding(false);
                    setEditingId(project.id);
                    scrollToTop();
                  }}
                />
              ))}
            </ul>
          </>
        )}
      </Panel>
    </div>
  );
}
