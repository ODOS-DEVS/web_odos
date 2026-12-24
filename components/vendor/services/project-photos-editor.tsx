"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Camera, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import type { ProjectImage, ProviderProject } from "@/types/services";
import { useAddProjectImages, useRemoveProjectImage } from "./use-provider-projects";

/** Matches the server's cap, so the limit is stated before a request fails. */
export const MAX_PROJECT_PHOTOS = 16;

const GROUPS: { kind: ProjectImage["kind"]; title: string; description: string }[] = [
  {
    kind: "before",
    title: "Before",
    description: "How it looked when you arrived.",
  },
  {
    kind: "after",
    title: "After",
    description: "The same view once you'd finished.",
  },
  {
    kind: "gallery",
    title: "More photos",
    description: "Details, the work in progress, the finished job from other angles.",
  },
];

function PhotoGroup({
  project,
  kind,
  title,
  description,
  room,
}: {
  project: ProviderProject;
  kind: ProjectImage["kind"];
  title: string;
  description: string;
  room: number;
}) {
  const addImages = useAddProjectImages(project.id);
  const removeImage = useRemoveProjectImage(project.id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const photos = project.images
    .filter((image) => image.kind === kind)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const inputId = `project-${project.id}-${kind}-upload`;

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    // Reset immediately so picking the same file twice still fires a change.
    event.target.value = "";
    if (picked.length === 0) return;

    setError(null);
    const images = picked.filter((file) => file.type.startsWith("image/"));
    if (images.length < picked.length) {
      setError("Only photos can be added here. We left out the other files.");
    }
    if (images.length === 0) return;
    if (room <= 0) {
      return setError(`A project can hold ${MAX_PROJECT_PHOTOS} photos. Remove one to add another.`);
    }
    const files = images.slice(0, room);
    if (files.length < images.length) {
      setError(
        `Only ${files.length} of ${images.length} photos fit — a project holds ${MAX_PROJECT_PHOTOS}.`,
      );
    }

    addImages.mutate(
      { files, kind },
      {
        onSuccess: () =>
          toast.success(files.length === 1 ? "Photo added" : `${files.length} photos added`),
        onError: (e) => setError(e instanceof Error ? e.message : "We couldn't upload that. Try again."),
      },
    );
  };

  // "More photos" reads as "more photos", not "more photos photos".
  const noun = kind === "gallery" ? "more" : title.toLowerCase();

  return (
    <section aria-labelledby={`${inputId}-title`} className="min-w-0 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h5 id={`${inputId}-title`} className="text-sm font-semibold">
            {title}
            <span className="ml-2 text-xs font-normal text-muted">{photos.length}</span>
          </h5>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
        <input
          ref={fileInput}
          id={inputId}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          tabIndex={-1}
          onChange={onPick}
          aria-label={`Add ${noun} photos`}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-11 w-full sm:h-9 sm:w-auto"
          aria-label={addImages.isPending ? undefined : `Add ${noun} photos`}
          disabled={addImages.isPending || room <= 0}
          onClick={() => fileInput.current?.click()}
        >
          {addImages.isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Uploading…
            </>
          ) : (
            <>
              <Camera className="size-3.5" aria-hidden />
              Add photos
            </>
          )}
        </Button>
      </div>

      {photos.length > 0 ? (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]">
          {photos.map((photo, index) => (
            <li key={photo.id} className="relative">
              <Media
                src={photo.url}
                name={project.title}
                alt={`${title} photo ${index + 1} of ${project.title}`}
                sizes="(min-width:640px) 8rem, 45vw"
                className="aspect-square w-full rounded-xl"
              />
              {kind !== "gallery" && (
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-foreground/85 px-1.5 py-0.5 text-[11px] font-medium text-background">
                  {index + 1}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1 right-1 size-11 bg-surface/90 p-0 hover:bg-surface sm:size-7"
                disabled={removeImage.isPending}
                aria-label={`Remove ${noun === "more" ? "" : `${noun} `}photo ${index + 1}`}
                onClick={() =>
                  removeImage.mutate(photo.id, {
                    onSuccess: () => toast.success("Photo removed"),
                    onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't remove that."),
                  })
                }
              >
                <Trash2 className="size-3.5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-lg border border-dashed border-line p-4 text-center text-xs text-muted">
          No {noun} photos yet
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

/** The three photo groups of a saved project, sharing one cap between them. */
export function ProjectPhotosEditor({ project }: { project: ProviderProject }) {
  const total = project.images.length;
  const room = MAX_PROJECT_PHOTOS - total;
  const befores = project.images.filter((image) => image.kind === "before").length;
  const afters = project.images.filter((image) => image.kind === "after").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-base font-semibold">Photos</h4>
        <span role="status" className="text-xs text-muted">
          {room > 0
            ? `${total} of ${MAX_PROJECT_PHOTOS} used`
            : `All ${MAX_PROJECT_PHOTOS} used — remove one to add another`}
        </span>
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-line bg-surface-muted p-3 text-sm text-foreground">
        <ArrowLeftRight className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        <span>
          Before and after photos are paired in the order you add them: the first before goes with the
          first after, and so on.
          {befores !== afters && (
            <span className="mt-1 block text-xs text-muted">
              You have {befores} before and {afters} after, so{" "}
              {Math.abs(befores - afters) === 1 ? "one photo isn't" : `${Math.abs(befores - afters)} photos aren't`}{" "}
              paired yet.
            </span>
          )}
        </span>
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {GROUPS.map((group) => (
          <div key={group.kind} className={group.kind === "gallery" ? "lg:col-span-2" : undefined}>
            <PhotoGroup project={project} room={room} {...group} />
          </div>
        ))}
      </div>
    </div>
  );
}
