import { apiFetch } from "./http";
import { SERVICE_ENDPOINTS } from "@/libs/api-endpoint";
import { toProject, type ProjectRead } from "@/services/services.service";
import type { ProjectImage, ProviderProject, ProviderProjectInput } from "@/types/services";

const toWire = (input: ProviderProjectInput) => ({
  title: input.title,
  summary: input.summary,
  description: input.description,
  location: input.location,
  completed_on: input.completedOn,
  duration_label: input.durationLabel,
  tags: input.tags,
  service_id: input.serviceId,
  is_published: input.isPublished,
  sort_order: input.sortOrder,
});

/** A provider's own past-work projects. Every call is scoped to the signed-in provider's store. */
export const providerProjectsService = {
  async list(): Promise<ProviderProject[]> {
    const rows = await apiFetch<ProjectRead[]>(SERVICE_ENDPOINTS.vendorProjects, { revalidate: false });
    return rows.map(toProject);
  },

  async create(input: ProviderProjectInput): Promise<ProviderProject> {
    return toProject(
      await apiFetch<ProjectRead>(SERVICE_ENDPOINTS.vendorProjects, {
        method: "POST",
        body: toWire(input),
        revalidate: false,
      }),
    );
  },

  async update(projectId: string, input: ProviderProjectInput): Promise<ProviderProject> {
    return toProject(
      await apiFetch<ProjectRead>(SERVICE_ENDPOINTS.vendorProject(projectId), {
        method: "PUT",
        body: toWire(input),
        revalidate: false,
      }),
    );
  },

  async remove(projectId: string): Promise<void> {
    await apiFetch<void>(SERVICE_ENDPOINTS.vendorProject(projectId), { method: "DELETE", revalidate: false });
  },

  /** Before and after frames pair up in the order they were added. */
  async addImages(
    projectId: string,
    files: File[],
    kind: ProjectImage["kind"],
    caption?: string | null,
  ): Promise<ProviderProject> {
    const form = new FormData();
    for (const file of files) form.append("images", file);
    form.append("kind", kind);
    if (caption?.trim()) form.append("caption", caption.trim());
    return toProject(
      await apiFetch<ProjectRead>(SERVICE_ENDPOINTS.vendorProjectImages(projectId), {
        method: "POST",
        body: form,
        revalidate: false,
      }),
    );
  },

  async removeImage(projectId: string, imageId: string): Promise<ProviderProject> {
    return toProject(
      await apiFetch<ProjectRead>(SERVICE_ENDPOINTS.vendorProjectImage(projectId, imageId), {
        method: "DELETE",
        revalidate: false,
      }),
    );
  },
};
