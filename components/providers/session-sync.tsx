"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { updateSessionUser } from "@/libs/auth-session";
import { useSession } from "@/hooks/use-auth";
import { authQueries } from "@/services/queries";

/**
 * Keeps the signed-in account in step with the server.
 *
 * The session stores the user exactly as they were at login and never looked
 * again. `authQueries.me` existed and nothing ever ran it. So anything decided
 * elsewhere -- an admin approving a vendor application, a rejection, a
 * suspension -- never reached an open browser. An approved vendor went on being
 * shown "Become a Vendor" indefinitely, and the only cure was logging out and
 * back in, which nobody thinks to do because nothing suggests the page is
 * stale.
 *
 * Refetched when the tab regains focus, because that is exactly the moment
 * somebody returns from being told they were approved.
 *
 * Renders nothing. It is a listener, not a component with an opinion about the
 * page, so it can sit at the root without affecting what anything looks like.
 */
export function SessionSync() {
  const session = useSession();
  const { data } = useQuery({
    ...authQueries.me(),
    enabled: Boolean(session),
    refetchOnWindowFocus: true,
    // A failed refresh must not sign anybody out: the stored session is still
    // valid, and a flaky network is not a logout.
    retry: 1,
  });

  useEffect(() => {
    if (data) updateSessionUser(data);
  }, [data]);

  return null;
}
