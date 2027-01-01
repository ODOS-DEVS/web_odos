export type ReportTarget = "chat_message" | "chat_thread" | "review" | "service_review" | "store" | "product" | "service";

export type ReportReason =
  | "rude"
  | "scam"
  | "sexual_or_violent"
  | "misleading"
  | "not_allowed"
  | "private_details"
  | "spam"
  | "other";

export type ReportInput = { target: ReportTarget; targetId: string; reason: ReportReason; note: string };

/** Where the person to block was met. Reviews never give an account id away, so none is asked for. */
export type BlockSource = { source: "chat_thread" | "review" | "service_review"; sourceId: string };

export type Block = {
  id: string;
  knownAs: "shop" | "shopper" | "reviewer";
  name: string;
  createdAt: string;
};
