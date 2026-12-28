import { SAFETY_ENDPOINTS } from "@/libs/api-endpoint";
import type { Block, BlockSource, ReportInput } from "@/types/safety";
import { apiFetch } from "./http";

type BlockRead = { id: string; known_as: Block["knownAs"]; name: string; created_at: string };

const toBlock = (row: BlockRead): Block => ({
  id: row.id,
  knownAs: row.known_as,
  name: row.name,
  createdAt: row.created_at,
});

export const safetyService = {
  /** Sending the same report again is fine; the API keeps one. Resolves to the thank-you to show. */
  report: async (input: ReportInput): Promise<string> =>
    (
      await apiFetch<{ message: string }>(SAFETY_ENDPOINTS.reports, {
        method: "POST",
        body: {
          target_type: input.target,
          target_id: input.targetId,
          reason: input.reason,
          note: input.note.trim() || null,
        },
      })
    ).message,

  blocks: async (): Promise<Block[]> =>
    (await apiFetch<BlockRead[]>(SAFETY_ENDPOINTS.blocks, { revalidate: false })).map(toBlock),

  block: async ({ source, sourceId }: BlockSource): Promise<Block> =>
    toBlock(
      await apiFetch<BlockRead>(SAFETY_ENDPOINTS.blocks, {
        method: "POST",
        body: { source, source_id: sourceId },
      }),
    ),

  unblock: (blockId: string) => apiFetch<void>(SAFETY_ENDPOINTS.block(blockId), { method: "DELETE" }),
};
