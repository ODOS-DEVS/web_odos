"use client";

import { BadgeCheck, Clock } from "lucide-react";
import { ChatConversation } from "@/components/chat/chat-view";
import { RequireLogin } from "@/components/auth/require-login";
import { Container } from "@/components/ui/container";
import { useSupportThread } from "@/hooks/use-chats";
import { ODOS_PHONE_DISPLAY, ODOS_PHONE_TEL, ODOS_WHATSAPP_URL } from "@/libs/odos-contact";

/**
 * Talking to ODOS, rather than to a shop.
 *
 * The backend has had `POST /chat/threads/support` all along and the mobile app
 * uses it; the web only knew how to open a thread with a *store*. So a shopper
 * on the website could message the seller they were arguing with, and had no
 * way at all to reach the people who could settle it.
 *
 * Reuses `ChatConversation` rather than growing a second message list. The
 * difference between this and a shop thread is who is on the other end, not how
 * a conversation works, and two implementations would drift.
 */
export function SupportChatView({ subject }: { subject?: string }) {
  return (
    <Container className="py-3 sm:py-12">
      <h1 className="sr-only">Message the ODOS team</h1>
      <RequireLogin
        next={subject ? `/help/chat?about=${encodeURIComponent(subject)}` : "/help/chat"}
        message="Log in to message the ODOS team."
      >
        <SupportThread subject={subject} />
      </RequireLogin>
    </Container>
  );
}

function SupportThread({ subject }: { subject?: string }) {
  const thread = useSupportThread(subject);
  const status = thread.data?.supportStatus ?? null;
  const assignee = thread.data?.assignedAdminName ?? null;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Said before the conversation, not after: someone writing in wants to
          know whether anyone is there. "Waiting" and "Ama has this" are
          different things to be told, and neither is obvious from a message
          list with no reply in it yet. */}
      {thread.data ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {status === "resolved" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 font-medium text-success">
              <BadgeCheck className="size-4" aria-hidden />
              Marked resolved — write again to reopen it
            </span>
          ) : assignee ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 font-medium text-accent">
              <BadgeCheck className="size-4" aria-hidden />
              {assignee} is on this
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-muted">
              <Clock className="size-4" aria-hidden />
              Waiting for the ODOS team
            </span>
          )}
        </div>
      ) : null}

      <ChatConversation
        peer={{ name: "ODOS Support", logoUrl: null }}
        threadId={thread.data?.id}
        isOpening={thread.isPending}
        // Phones: header (~7.5rem), the status line and the note below all
        // fit with the message box still on screen.
        className="h-[max(20rem,calc(100dvh-14.5rem))] sm:h-[calc(100dvh-10rem)]"
      />

      {/* A chat nobody has answered yet is not much use to someone whose order
          is going wrong this minute. The number is the same one on the help
          page; this is just where it is needed most. */}
      <p className="text-center text-[13px] text-muted sm:text-xs">
        Urgent? Call{" "}
        <a href={ODOS_PHONE_TEL} className="font-medium text-foreground underline underline-offset-4">
          {ODOS_PHONE_DISPLAY}
        </a>{" "}
        or{" "}
        <a
          href={ODOS_WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-foreground underline underline-offset-4"
        >
          message it on WhatsApp
        </a>
        .
      </p>
    </div>
  );
}
