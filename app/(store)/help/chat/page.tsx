import type { Metadata } from "next";
import { SupportChatView } from "@/components/chat/support-chat-view";
import { first } from "@/libs/url";

export const metadata: Metadata = {
  title: "Message ODOS",
  description: "Talk to the ODOS team about an order, a payment or your account.",
};

export default async function SupportChatPage({ searchParams }: PageProps<"/help/chat">) {
  const raw = await searchParams;
  // `?about=` is a hint for whoever picks the conversation up -- usually an
  // order number, carried from the page the person asked for help on. It is
  // sent only when the thread is first opened; the API keeps one per person.
  const subject = first(raw.about)?.trim() || undefined;
  return <SupportChatView subject={subject} />;
}
