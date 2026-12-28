import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary } from "@tanstack/react-query";
import { ResourceDetailView } from "@/components/resources/resource-detail-view";
import { dehydrated, getServerQueryClient } from "@/libs/query-client.server";
import { ownedImageOrNull } from "@/libs/image-host";
import { plainText } from "@/libs/resource-body";
import { KIND_COPY } from "@/libs/resource-format";
import { resourceJsonLd } from "@/libs/resource-seo";
import { resourceQueries } from "@/services/queries";
import type { ResourceDetail } from "@/types/resources";
import { CONFIG } from "@/utils/config";

function statusOf(error: unknown) {
  return error instanceof Error && "status" in error ? (error as { status: unknown }).status : undefined;
}

export async function generateMetadata({ params }: PageProps<"/resources/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    // Shares the per-request client with the page body, so this costs no extra request.
    const resource = await getServerQueryClient().fetchQuery(resourceQueries.detail(slug));
    const description = plainText(resource.summary) || `${KIND_COPY[resource.kind].label} on ODOS Resources.`;
    const image = ownedImageOrNull(resource.coverImageUrl) ?? ownedImageOrNull(resource.video?.thumbnailUrl);
    const canonical = `/resources/${encodeURIComponent(resource.slug)}`;
    return {
      title: resource.title,
      description,
      alternates: { canonical },
      openGraph: {
        title: resource.title,
        description,
        url: canonical,
        type: resource.kind === "video" ? "video.other" : "article",
        ...(image ? { images: [image] } : {}),
      },
      twitter: { card: image ? "summary_large_image" : "summary", title: resource.title, description },
      // Members-only content is not something to put in search results.
      ...(resource.isMembersOnly ? { robots: { index: false } } : {}),
    };
  } catch {
    return { title: "Resources" };
  }
}

export default async function ResourcePage({ params }: PageProps<"/resources/[slug]">) {
  const { slug } = await params;
  const queryClient = getServerQueryClient();
  let resource: ResourceDetail | null = null;
  try {
    resource = await queryClient.fetchQuery(resourceQueries.detail(slug));
  } catch (error) {
    // Unknown, unpublished or archived: a real 404. Anything else (members
    // only, API down) still renders and the page explains itself.
    const status = statusOf(error);
    if (status === 404 || status === 422) notFound();
  }

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      {resource && !resource.isMembersOnly && (
        <script
          type="application/ld+json"
          // Server-generated from validated fields; `<` escaped so it cannot close the tag.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(resourceJsonLd(resource, CONFIG.SITE_URL)).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ResourceDetailView slug={slug} />
    </HydrationBoundary>
  );
}
