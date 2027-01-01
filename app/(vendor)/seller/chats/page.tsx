import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { ChatsTab } from "@/components/account/chats-tab";
import { PageHeader } from "@/components/vendor/vendor-ui";

export const metadata: Metadata = { title: "Messages" };

export default function SellerChatsPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Messages"
        description="Conversations with your customers, and with ODOS."
        actions={
          /* A vendor could message the customer they were disputing with and
             had no way to reach the people who could settle it. The thread is
             the same one they would get from the help page -- one conversation
             with ODOS per person, wherever it is opened from. */
          <Link
            href="/help/chat"
            className="press inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:min-h-10"
          >
            <MessageSquare className="size-4" aria-hidden />
            Message ODOS
          </Link>
        }
      />
      {/* The vendor side. Without this it renders the shopper inbox. */}
      <ChatsTab scope="vendor" />
    </div>
  );
}
