"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { safetyService } from "@/services/safety.service";
import { useSession } from "./use-auth";

const BLOCKS = ["safety", "blocks"] as const;

export function useReport() {
  return useMutation({ mutationFn: safetyService.report });
}

/** Everyone I blocked, newest first. */
export function useBlocks() {
  const session = useSession();
  return useQuery({ queryKey: BLOCKS, queryFn: safetyService.blocks, enabled: Boolean(session) });
}

/** A block changes what chats allow and which reviews show, so both are read again. */
function useRefreshAfterBlock() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [BLOCKS, ["chat"], ["reviews"], ["services", "reviews"]].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export function useBlock() {
  return useMutation({ mutationFn: safetyService.block, onSuccess: useRefreshAfterBlock() });
}

export function useUnblock() {
  return useMutation({ mutationFn: safetyService.unblock, onSuccess: useRefreshAfterBlock() });
}
