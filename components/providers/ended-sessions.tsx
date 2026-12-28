"use client";

import { useEffect } from "react";
import { sendEndedSessions } from "@/libs/ended-sessions";

/** Finishes a log-out the server hadn't heard about when the page was closed. */
export function EndedSessions() {
  useEffect(() => void sendEndedSessions(), []);
  return null;
}
