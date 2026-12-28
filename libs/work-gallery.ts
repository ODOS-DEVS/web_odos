import type { ProviderProject } from "@/types/services";

/** One thing the viewer can show: a comparison, or a single photograph. */
export type Frame =
  | { type: "compare"; before: string; after: string; caption: string | null }
  | { type: "photo"; url: string; caption: string | null };

/** A card in the gallery: a real project, or a loose photograph of the listing. */
export type GalleryItem = {
  id: string;
  title: string;
  coverUrl: string | null;
  frames: Frame[];
  project: ProviderProject | null;
};


/**
 * Before and after frames pair in order: the first before with the first
 * after. Anything left unpaired is shown as an ordinary photograph, so a
 * provider who uploads three befores and two afters loses nothing.
 */
export function framesForProject(project: ProviderProject): Frame[] {
  const sorted = [...project.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const befores = sorted.filter((i) => i.kind === "before");
  const afters = sorted.filter((i) => i.kind === "after");
  const pairs = Math.min(befores.length, afters.length);
  const frames: Frame[] = [];
  for (let i = 0; i < pairs; i += 1) {
    frames.push({
      type: "compare",
      before: befores[i].url,
      after: afters[i].url,
      caption: afters[i].caption ?? befores[i].caption,
    });
  }
  for (const image of [...afters.slice(pairs), ...sorted.filter((i) => i.kind === "gallery"), ...befores.slice(pairs)]) {
    frames.push({ type: "photo", url: image.url, caption: image.caption });
  }
  return frames;
}

/** Projects first; then the listing's own photographs, each its own card. */
export function buildGalleryItems(
  projects: ProviderProject[],
  photos: { url: string; caption: string | null }[],
  fallbackTitle: string,
): GalleryItem[] {
  const seen = new Set<string>();
  const items: GalleryItem[] = projects.map((project) => {
    for (const image of project.images) seen.add(image.url);
    return {
      id: project.id,
      title: project.title,
      coverUrl: project.coverUrl ?? project.images[0]?.url ?? null,
      frames: framesForProject(project),
      project,
    };
  });
  photos.forEach((photo, index) => {
    if (seen.has(photo.url)) return;
    seen.add(photo.url);
    items.push({
      id: `photo-${index}`,
      title: photo.caption ?? fallbackTitle,
      coverUrl: photo.url,
      frames: [{ type: "photo", url: photo.url, caption: photo.caption }],
      project: null,
    });
  });
  return items.filter((item) => item.frames.length > 0);
}

