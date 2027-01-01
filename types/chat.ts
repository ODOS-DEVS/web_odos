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
  /** A conversation with ODOS rather than with a shop. */
  isSupport: boolean;
  /**
   * Where a support conversation stands. Null on a shop thread.
   *
   * `waiting_on_admin` is the shopper's turn to be answered, which is the only
   * one worth saying out loud to them -- the others read as either normal or
   * finished.
   */
  supportStatus: "waiting_on_admin" | "waiting_on_customer" | "resolved" | null;
  /** Who at ODOS picked it up, once somebody has. */
  assignedAdminName: string | null;
  /** False once either side has blocked the other. */
  canMessage: boolean;
  /** My own block, for Unblock. Null when it was the other side. */
  myBlockId: string | null;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  text: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  attachmentName: string | null;
  createdAt: string;
};
