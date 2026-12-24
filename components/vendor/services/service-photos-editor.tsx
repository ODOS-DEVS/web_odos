"use client";

import { photoTriggersReview } from "@/libs/service-review";
import { useRef, useState } from "react";
import { Camera, ImageOff, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import {
  useAddServiceImages,
  useDeleteServiceImage,
  useServiceImages,
} from "@/hooks/use-services";

/** Matches the server's cap, so the limit is stated before a request fails. */
const MAX_PHOTOS = 10;

/**
 * Photographs of finished work.
 *
 * The storefront card has had a 4:3 image slot since the services
 * marketplace was built, and nothing could fill it — so every listing
 * rendered as a coloured initials block. For a trade this is the whole
 * argument: a customer deciding between two electricians looks at the work,
 * not at the description. It is also far easier to supply than writing one.
 *
 * The first photo is the one the catalogue shows, which is said plainly
 * rather than left to be discovered.
 */
export function ServicePhotosEditor({
  serviceId,
  title,
  status,
  onDone,
}: {
  serviceId: string;
  title: string;
  /** The listing's status: adding a photo to a live or paused listing sends it back to review (BIZ-016). */
  status?: string;
  onDone: () => void;
}) {
  const photos = useServiceImages(serviceId);
  const addImages = useAddServiceImages(serviceId);
  const removeImage = useDeleteServiceImage(serviceId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = photos.data ?? [];
  const room = MAX_PHOTOS - rows.length;

  const onPick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    // Reset immediately so picking the same file twice still fires a change.
    event.target.value = "";
    if (files.length === 0) return;

    setError(null);
    if (room <= 0) {
      return setError(`You can show ${MAX_PHOTOS} photos. Remove one to add another.`);
    }

    addImages.mutate(files.slice(0, room), {
      onSuccess: (created) =>
        toast.success(
          `${created.length === 1 ? "Photo added" : `${created.length} photos added`}${
            photoTriggersReview(status) ? " — ODOS will review the listing again" : ""
          }`,
        ),
      onError: (e) =>
        setError(e instanceof Error ? e.message : "We couldn't upload that. Try again."),
    });
  };

  return (
    <Panel>
      <PanelHeader
        title={`Photos of ${title}`}
        action={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1 size-11 shrink-0 sm:size-9"
            onClick={onDone}
            aria-label="Close photos"
          >
            <X className="size-4" aria-hidden />
          </Button>
        }
      />

      <div className="space-y-4 p-4 sm:p-5">
        <p className="text-sm text-muted">
          Show work you&apos;ve finished. Customers choose a tradesperson by looking, and the first
          photo is the one your listing shows in the catalogue.
        </p>
        {photoTriggersReview(status) && (
          <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-foreground">
            Adding a photo sends this service back to ODOS for review. It is off your storefront until
            it is approved again. Removing a photo doesn&apos;t.
          </p>
        )}

        {photos.isPending ? (
          <p role="status" className="text-sm text-muted">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line p-8 text-center">
            <ImageOff className="mx-auto size-8 text-muted" aria-hidden />
            <p className="mt-3 text-sm font-medium">No photos yet</p>
            <p className="mt-1 text-sm text-muted">
              Listings without a photo show an empty square on the catalogue.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {rows.map((photo, index) => (
              <li key={photo.id} className="group relative">
                <Media
                  src={photo.imageUrl}
                  name={title}
                  alt={`${title}, photo ${index + 1}`}
                  sizes="(min-width:1024px) 16rem, (min-width:640px) 30vw, 50vw"
                  className="aspect-[4/3] w-full rounded-xl"
                />
                {index === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-foreground/85 px-2 py-0.5 text-xs font-medium text-background">
                    Shown first
                  </span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-1 right-1 size-11 bg-surface/90 hover:bg-surface sm:size-9"
                  aria-label={`Remove photo ${index + 1}`}
                  disabled={removeImage.isPending}
                  onClick={() =>
                    removeImage.mutate(photo.id, {
                      onSuccess: () => toast.success("Photo removed"),
                      onError: (e) =>
                        toast.error(e instanceof Error ? e.message : "We couldn't remove that."),
                    })
                  }
                >
                  <Trash2 className="size-4 sm:size-3.5" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
            {error}
          </p>
        )}

        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          aria-hidden
          tabIndex={-1}
          onChange={onPick}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={addImages.isPending || room <= 0}
            onClick={() => fileInput.current?.click()}
          >
            {addImages.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Uploading…
              </>
            ) : (
              <>
                <Camera className="size-4" aria-hidden />
                Add photos
              </>
            )}
          </Button>
          <span role="status" className="text-xs text-muted">
            {room > 0
              ? `${rows.length} of ${MAX_PHOTOS} used`
              : `All ${MAX_PHOTOS} used — remove one to add another`}
          </span>
        </div>
      </div>
    </Panel>
  );
}
