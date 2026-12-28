import { FileText } from "lucide-react";
import { Media } from "@/components/ui/media";
import { isOwnedImage } from "@/libs/image-host";
import type { ChatMessage } from "@/types/chat";

/** The photo, voice note or file sent with a message. */
export function MessageAttachment({ message, sender }: { message: ChatMessage; sender: string }) {
  const { attachmentUrl: url, attachmentType: type, attachmentName: name } = message;
  if (!url || !/^https?:\/\//i.test(url)) return null;

  if (type === "audio") {
    return (
      <audio controls preload="metadata" src={url} aria-label={`Voice message from ${sender}`} className="h-11 w-64 max-w-full" />
    );
  }

  if (type === "image" && isOwnedImage(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="block w-60 max-w-full">
        <Media
          src={url}
          alt={`Photo from ${sender}. Opens full size`}
          name={sender}
          sizes="240px"
          className="aspect-square w-full rounded-xl"
        />
      </a>
    );
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 font-medium underline underline-offset-2">
      <FileText className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 break-all">{name || (type === "image" ? "Open photo" : "Open file")}</span>
    </a>
  );
}
