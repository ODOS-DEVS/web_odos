import type { Metadata } from "next";
import { AssistantConversation } from "@/components/assistant/assistant-conversation";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "ODOS Assistant",
  description: "Ask the ODOS Assistant to find products, compare prices and point you to the right store.",
};

export default function AssistantPage() {
  return (
    <Container className="py-4 sm:py-10">
      <SectionHeading
        as="h1"
        title="ODOS Assistant"
        description="Ask for products, prices or a store and I'll search the marketplace for you."
      />
      {/* dvh, not vh: on a phone vh counts the space under the browser bar, so
          the message box started below the fold. */}
      <div className="mt-4 flex h-[max(22rem,calc(100dvh-15rem))] flex-col overflow-hidden rounded-xl border border-line bg-surface sm:mt-6 sm:h-[min(42rem,calc(100dvh-16rem))]">
        <AssistantConversation className="min-h-0 flex-1" autoFocus />
      </div>
    </Container>
  );
}
