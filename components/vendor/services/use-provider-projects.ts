"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/hooks/use-auth";
import { providerProjectsService } from "@/services/provider-projects.service";
import type { ProjectImage, ProviderProject, ProviderProjectInput } from "@/types/services";

const projectKeys = {
  mine: ["services", "projects", "mine"] as const,
};

/** The provider's own past-work projects, published or not. */
export function useProviderProjects(enabled = true) {
  // Never behind the short-circuit: a hook has to run on every render.
  const signedIn = Boolean(useSession());
  return useQuery({
    queryKey: projectKeys.mine,
    queryFn: () => providerProjectsService.list(),
    enabled: enabled && signedIn,
    retry: false,
  });
}

/**
 * Every write returns the project as it now stands, so the list is patched in
 * place straight away (no flash of the old photo set) and then refetched. The
 * public listing pages carry published projects too, so they go stale as well.
 */
function useProjectSync() {
  const queryClient = useQueryClient();
  return {
    put: (project: ProviderProject) =>
      queryClient.setQueryData<ProviderProject[]>(projectKeys.mine, (previous) => {
        if (!previous) return previous;
        const found = previous.some((row) => row.id === project.id);
        return found
          ? previous.map((row) => (row.id === project.id ? project : row))
          : [...previous, project];
      }),
    invalidate: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.mine });
      queryClient.invalidateQueries({ queryKey: ["services", "detail"] });
    },
  };
}

export function useCreateProject() {
  const sync = useProjectSync();
  return useMutation({
    mutationFn: (input: ProviderProjectInput) => providerProjectsService.create(input),
    onSuccess: (project) => sync.put(project),
    onSettled: sync.invalidate,
  });
}

export function useUpdateProject() {
  const sync = useProjectSync();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ProviderProjectInput }) =>
      providerProjectsService.update(id, input),
    onSuccess: (project) => sync.put(project),
    onSettled: sync.invalidate,
  });
}

export function useRemoveProject() {
  const sync = useProjectSync();
  return useMutation({
    mutationFn: (id: string) => providerProjectsService.remove(id),
    onSettled: sync.invalidate,
  });
}

export function useAddProjectImages(projectId: string) {
  const sync = useProjectSync();
  return useMutation({
    mutationFn: ({ files, kind }: { files: File[]; kind: ProjectImage["kind"] }) =>
      providerProjectsService.addImages(projectId, files, kind),
    onSuccess: (project) => sync.put(project),
    onSettled: sync.invalidate,
  });
}

export function useRemoveProjectImage(projectId: string) {
  const sync = useProjectSync();
  return useMutation({
    mutationFn: (imageId: string) => providerProjectsService.removeImage(projectId, imageId),
    onSuccess: (project) => sync.put(project),
    onSettled: sync.invalidate,
  });
}
