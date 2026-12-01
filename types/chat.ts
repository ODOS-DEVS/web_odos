/** The vendor's store as chat returns it — a summary, not the full `catalog.Store`. */
export type ChatStoreSummary = {
  id: string;
  name: string;
  imageUrl: string | null;
};

export type ChatSubjectKind = "product" | "service";

/** What a conversation is about. The API sets one kind at a time. */
export type ChatSubject = {
  kind: ChatSubjectKind;
  id: string | null;
  title: string;
  imageUrl: string | null;
};

/** What the caller asks to attach when opening a thread. */
export type ChatSubjectInput =
  | { kind: "service"; id: string }
  | { kind: "product"; id: string; title: string; imageUrl: string | null };

export type ChatThread = {
  id: string;
  store: ChatStoreSummary | null;
  /** The person on the other end (vendor, or an admin on a support thread). */
  counterpartName: string;
  counterpartAvatarUrl: string | null;
  subject: string | null;
  /**
   * What this conversation is about — the product or the service listing the
   * customer opened it from. Null for a general "hello, are you open" thread.
   */
  about: ChatSubject | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  /** Resolved from the sender's role, so the bubble knows which side to sit on. */
  from: "me" | "store";
  text: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  createdAt: string;
};
