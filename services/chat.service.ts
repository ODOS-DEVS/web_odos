import { CHAT_ENDPOINTS } from "@/libs/api-endpoint";
export type ChatScope = "customer" | "vendor" | "support";

import type { ChatMessage, ChatSubjectInput, ChatThread } from "@/types/chat";
import { titleFromSlugLike } from "@/libs/format";
import { apiFetch } from "./http";

type ChatStoreSummaryRead = { id: string; title: string; image_url?: string | null };
type ChatCounterpartRead = { user_id: string; name: string; avatar_url?: string | null; role: string };

type ChatThreadRead = {
  id: string;
  store?: ChatStoreSummaryRead | null;
  counterpart?: ChatCounterpartRead | null;
  subject?: string | null;
  /** What the conversation is about. Only one is ever set — the API clears the other. */
  product?: { id?: string | null; title?: string | null; image_url?: string | null } | null;
  service?: { id?: string | null; title?: string | null; image_url?: string | null } | null;
  last_message_text?: string | null;
  last_message_at?: string | null;
  unread_count?: number;
  /** `store` or `support`. The API has always sent it; nothing here read it. */
  thread_type?: string | null;
  /** `waiting_on_admin` | `waiting_on_customer` | `resolved`, on support only. */
  support_status?: string | null;
  assigned_admin_name?: string | null;
  resolved_at?: string | null;
  can_message?: boolean;
  my_block_id?: string | null;
  created_at: string;
  updated_at: string;
};

type ChatMessageRead = {
  id: string;
  thread_id: string;
  sender_user_id: string;
  sender_role: string;
  body: string;
  attachment_url?: string | null;
  attachment_type?: string | null;
  attachment_name?: string | null;
  created_at: string;
};

function toThread(t: ChatThreadRead): ChatThread {
  const storeName = t.store ? titleFromSlugLike(t.store.title) : null;
  const counterpartName = t.counterpart?.name ? titleFromSlugLike(t.counterpart.name) : storeName;

  return {
    id: t.id,
    store: t.store ? { id: t.store.id, name: storeName!, imageUrl: t.store.image_url ?? null } : null,
    counterpartName: counterpartName ?? "ODOS",
    // The store's picture stands in only when nobody is named. A shopper without
    // a photo was being shown to the seller under the seller's own shop picture.
    counterpartAvatarUrl: t.counterpart ? (t.counterpart.avatar_url ?? null) : (t.store?.image_url ?? null),
    subject: t.subject ?? null,
    // The API only ever sets one of these, so the first match is the subject.
    about: t.service?.title
      ? { kind: "service" as const, id: t.service.id ?? null, title: t.service.title, imageUrl: t.service.image_url ?? null }
      : t.product?.title
        ? { kind: "product" as const, id: t.product.id ?? null, title: t.product.title, imageUrl: t.product.image_url ?? null }
        : null,
    lastMessage: t.last_message_text ?? null,
    lastMessageAt: t.last_message_at ?? null,
    unreadCount: t.unread_count ?? 0,
    isSupport: (t.thread_type ?? "store") === "support",
    supportStatus: (t.support_status ?? null) as ChatThread["supportStatus"],
    // Null until someone picks the conversation up. Worth showing: "nobody has
    // looked at this yet" and "Ama is on it" are different things to be told.
    assignedAdminName: t.assigned_admin_name ?? null,
    canMessage: t.can_message ?? true,
    myBlockId: t.my_block_id ?? null,
    updatedAt: t.updated_at,
  };
}

function toMessage(m: ChatMessageRead): ChatMessage {
  return {
    id: m.id,
    senderId: m.sender_user_id,
    text: m.body,
    attachmentUrl: m.attachment_url ?? null,
    attachmentType: m.attachment_type ?? null,
    attachmentName: m.attachment_name ?? null,
    createdAt: m.created_at,
  };
}

export const chatService = {
  /**
   * Conversations for one side of the marketplace.
   *
   * `scope` is not optional in practice: the API defaults to `customer`, so
   * omitting it asked for the vendor's own *shopper* conversations. Seller
   * Center did exactly that and showed "No conversations found" while chat
   * notifications kept arriving for threads it was not asking about.
   */
  async threads(scope: ChatScope = "customer"): Promise<ChatThread[]> {
    const rows = await apiFetch<ChatThreadRead[]>(CHAT_ENDPOINTS.threads, {
      query: { scope },
      revalidate: false,
    });
    // Most recently active first — the API does not guarantee an order.
    return rows
      .map(toThread)
      .sort((a, b) => Date.parse(b.lastMessageAt ?? b.updatedAt) - Date.parse(a.lastMessageAt ?? a.updatedAt));
  },

  /**
   * Opens (or reuses) the thread with a vendor. Safe to call every time the chat page loads.
   *
   * `about` records what the customer came to ask about. There is one thread per
   * store, so naming a subject replaces the previous one — the API clears the
   * other kind, since a conversation showing both a toaster and a plumbing job
   * tells the vendor neither.
   *
   * For a service only the id is sent: the server reads the title and picture
   * off the listing. The product path still sends all three because that is
   * the contract the shipped mobile app relies on.
   */
  async ensureStoreThread(storeId: string, about?: ChatSubjectInput): Promise<ChatThread> {
    const body =
      about?.kind === "service"
        ? { service_id: about.id }
        : about?.kind === "product"
          ? { product_id: about.id, product_title: about.title, product_image_url: about.imageUrl }
          : {};
    return toThread(await apiFetch<ChatThreadRead>(CHAT_ENDPOINTS.storeThread(storeId), { method: "POST", body }));
  },

  /**
   * Open, or reopen, the conversation with ODOS.
   *
   * The API keeps one support thread per person, so this is safe to call from
   * every entry point — a shopper who asks for help from the order page and
   * again from the help page lands in the same conversation rather than
   * starting a second one nobody is watching.
   */
  async ensureSupportThread(subject?: string): Promise<ChatThread> {
    const trimmed = subject?.trim();
    return toThread(
      await apiFetch<ChatThreadRead>(CHAT_ENDPOINTS.supportThread, {
        method: "POST",
        body: trimmed ? { subject: trimmed } : {},
      }),
    );
  },

  async messages(threadId: string): Promise<ChatMessage[]> {
    const rows = await apiFetch<ChatMessageRead[]>(CHAT_ENDPOINTS.messages(threadId), { revalidate: false });
    return rows.map(toMessage);
  },

  /** The endpoint takes multipart (it also accepts attachments), so the body goes as `FormData`. */
  /** `attachment` rides along in the same multipart body the endpoint already expects. */
  async send(threadId: string, text: string, attachment?: File | null): Promise<ChatMessage> {
    const form = new FormData();
    form.append("body", text);
    if (attachment) form.append("attachment", attachment);
    return toMessage(
      await apiFetch<ChatMessageRead>(CHAT_ENDPOINTS.messages(threadId), { method: "POST", body: form, revalidate: false }),
    );
  },
};
