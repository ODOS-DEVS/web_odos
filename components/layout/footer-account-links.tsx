"use client";

import Link from "next/link";
import { useMounted } from "@/hooks/use-mounted";
import { useSession } from "@/hooks/use-auth";

/**
 * The two footer links that depend on who is reading.
 *
 * A signed-in shopper was being offered "Log in" and "Create an account" in the
 * footer of every page, which reads as though the site has forgotten them.
 *
 * Its own client component rather than making the whole footer client-side: the
 * footer is static apart from these two links, and the rest of it has no reason
 * to ship as JavaScript.
 *
 * Renders the signed-out pair until the session is known. Guessing the other way
 * would flash "My account" at someone who has to log in, and a wrong link is a
 * worse first impression than a brief one that is right for most visitors.
 */
export function FooterAccountLinks({ className }: { className?: string }) {
  const mounted = useMounted();
  const session = useSession();
  const signedIn = mounted && Boolean(session);

  const links = signedIn
    ? [
        { href: "/account", label: "My account" },
        { href: "/orders", label: "My orders" },
        { href: "/account?tab=bookings", label: "My bookings" },
      ]
    : [
        { href: "/login", label: "Log in" },
        { href: "/signup", label: "Create an account" },
      ];

  return (
    <>
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className={className}>
            {link.label}
          </Link>
        </li>
      ))}
    </>
  );
}
