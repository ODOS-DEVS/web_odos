import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ChatView } from "@/components/chat/chat-view";
import { loadStoreBySlug as loadStore } from "@/libs/store-by-slug.server";
import { isCanonicalStoreSlug } from "@/libs/store-lookup";

// Chat is addressed by store id, but the URL carries the slug. Resolved with the
// single-store endpoint: the store list omits services-only providers, whose
// "Message" button is exactly what leads here.

export async function generateMetadata({ params }: PageProps<"/stores/[slug]/chat">): Promise<Metadata> {
  const { slug } = await params;
  const store = await loadStore(slug);
  if (!store) return {};
  return { title: `Chat with ${store.name}` };
}

export default async function StoreChatPage({ params, searchParams }: PageProps<"/stores/[slug]/chat">) {
  const { slug } = await params;
  const store = await loadStore(slug);
  if (!store) notFound();

  // `?service=` records which listing the enquiry is about, so the provider
  // does not have to open by asking what it is regarding. Only the id travels
  // — the API reads the title and picture off the listing itself.
  const { service } = await searchParams;
  const serviceId = typeof service === "string" && service.trim() ? service.trim() : undefined;
  // The negotiation screen links here by store id; keep one address per store.
  if (!isCanonicalStoreSlug(store, slug)) {
    redirect(`/stores/${store.slug}/chat${serviceId ? `?service=${encodeURIComponent(serviceId)}` : ""}`);
  }

  // The thread and its messages are private, so they are fetched client-side after login.
  return <ChatView store={store} serviceId={serviceId} />;
}
