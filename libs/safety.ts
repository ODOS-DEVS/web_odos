import type { Block, ReportReason, ReportTarget } from "@/types/safety";

const LABELS: Record<ReportReason, string> = {
  rude: "Rude or threatening",
  scam: "Scam or fraud",
  sexual_or_violent: "Sexual or violent",
  misleading: "Fake or misleading",
  not_allowed: "Shouldn’t be sold here",
  private_details: "Shares private details",
  spam: "Spam",
  other: "Something else",
};

const CHAT: ReportReason[] = ["rude", "scam", "sexual_or_violent", "spam", "other"];
const REVIEW: ReportReason[] = ["rude", "misleading", "private_details", "sexual_or_violent", "spam", "other"];
const LISTING: ReportReason[] = ["scam", "misleading", "not_allowed", "sexual_or_violent", "other"];

const REASONS: Record<ReportTarget, ReportReason[]> = {
  chat_message: CHAT,
  chat_thread: CHAT,
  review: REVIEW,
  service_review: REVIEW,
  store: LISTING,
  product: LISTING,
  service: LISTING,
};

/** Only the reasons that make sense for the thing being reported. */
export function reportReasons(target: ReportTarget) {
  return REASONS[target].map((value) => ({ value, label: LABELS[value] }));
}

/** What the report dialog says ODOS will see. Chats are private, so this has to be exact. */
export function reportCopy(target: ReportTarget): { title: string; description: string } {
  switch (target) {
    case "chat_message":
      return { title: "Report this message", description: "ODOS will see this message and who sent it." };
    case "chat_thread":
      return { title: "Report this chat", description: "ODOS will see the last 20 messages in this chat." };
    case "review":
    case "service_review":
      return { title: "Report this review", description: "ODOS will read the review and decide if it should stay." };
    case "store":
      return { title: "Report this shop", description: "ODOS will look at the shop. The shop isn’t told who reported it." };
    case "product":
      return { title: "Report this product", description: "ODOS will look at the product. The shop isn’t told who reported it." };
    case "service":
      return { title: "Report this service", description: "ODOS will look at the service. The provider isn’t told who reported it." };
  }
}

/** What blocking does, said before it is done. */
export function blockCopy(knownAs: Block["knownAs"]): string {
  switch (knownAs) {
    case "shop":
      return "You won’t get messages or price offers from each other. Orders you’ve already placed carry on as normal.";
    case "shopper":
      return "You won’t get messages or price offers from each other. Their orders carry on as normal, and they can still buy from your shop.";
    case "reviewer":
      return "You won’t see their reviews, and you can’t message each other.";
  }
}

/** The line in place of the message box, or null when messages can be sent. */
export function blockedLine(thread: { canMessage: boolean; myBlockId: string | null }, name: string): string | null {
  if (thread.canMessage) return null;
  return thread.myBlockId
    ? `You blocked ${name}. Neither of you can send messages here.`
    : "Messages can’t be sent in this chat.";
}
