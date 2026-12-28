"use client";

import Link from "next/link";
import { useState, type ComponentType } from "react";
import { ChevronRight, Mail, MessageCircle, MessageSquare, Phone } from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/libs/odos-contact";
import { cn } from "@/libs/cn";
import CONFIG from "@/utils/config";
import { ODOS_PHONE_DISPLAY, ODOS_PHONE_TEL, ODOS_WHATSAPP_URL } from "@/libs/odos-contact";

export const CONTACT_METHODS: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: string;
  title: string;
  subtitle: string;
  href: string;
  external?: boolean;
}[] = [
  {
    icon: MessageSquare,
    tone: "bg-accent-soft text-accent",
    title: "Message us",
    subtitle: "Chat with the ODOS team",
    href: "/help/chat",
  },
  {
    icon: Mail,
    tone: "bg-surface-muted text-foreground",
    title: "Email us",
    subtitle: SUPPORT_EMAIL,
    href: SUPPORT_MAILTO,
  },
  {
    icon: Phone,
    tone: "bg-surface-muted text-foreground",
    title: "Call us",
    subtitle: ODOS_PHONE_DISPLAY,
    href: ODOS_PHONE_TEL,
  },
  {
    icon: MessageCircle,
    tone: "bg-success-soft text-success",
    title: "WhatsApp",
    // The same number, said so plainly. "Chat with our team" hid the fact that
    // it is the number directly above, so it read as a separate channel that
    // might reach someone else.
    subtitle: ODOS_PHONE_DISPLAY,
    href: ODOS_WHATSAPP_URL,
    external: true,
  },
];

/** Footer trigger for a left-side contact drawer. Owns its own open state; no route or query param involved. */
export function ContactUsButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press inline-flex min-h-11 items-center text-xs text-muted underline sm:min-h-0 underline-offset-2 hover:text-foreground"
      >
        Contact us
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} side="left" title="Contact us" labelId="contact-drawer-heading">
        <div className="flex-1 overflow-y-auto px-5 py-6">
          <p className="text-sm leading-6 text-muted">
            Questions about an order, a vendor, or {CONFIG.SITE_NAME} itself? We usually reply within a day.
          </p>

          <div className="mt-6 space-y-3">
            {CONTACT_METHODS.map(({ icon: Icon, tone, title, subtitle, href, external }) => {
              // Every other method hands off to the OS -- mail, dialler,
              // WhatsApp -- where a plain anchor is right and the drawer being
              // left open behind it does not matter. A route inside the site is
              // the first one here that does not, so it navigates client-side
              // and closes the drawer on its way.
              const internal = href.startsWith("/");
              const Tag = internal ? Link : "a";
              return (
              <Tag
                key={title}
                href={href}
                onClick={internal ? () => setOpen(false) : undefined}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="press group flex items-center gap-3 rounded-xl border border-line p-4 transition-colors hover:border-foreground/40"
              >
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", tone)}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="block truncate text-xs text-muted">{subtitle}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Tag>
              );
            })}
          </div>
        </div>
      </Drawer>
    </>
  );
}
