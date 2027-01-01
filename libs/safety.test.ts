import { describe, expect, it } from "vitest";
import { blockedLine, reportCopy, reportReasons } from "./safety";
import type { ReportTarget } from "@/types/safety";

const TARGETS: ReportTarget[] = ["chat_message", "chat_thread", "review", "service_review", "store", "product", "service"];

describe("reporting", () => {
  it("always offers a way out for something not on the list", () => {
    for (const target of TARGETS) {
      const values = reportReasons(target).map((reason) => reason.value);
      expect(values.at(-1)).toBe("other");
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it("says how much of a private chat ODOS will read", () => {
    expect(reportCopy("chat_thread").description).toContain("last 20 messages");
    expect(reportCopy("chat_message").description).toContain("this message");
  });
});

describe("blockedLine", () => {
  it("says nothing while messages can be sent", () => {
    expect(blockedLine({ canMessage: true, myBlockId: null }, "Osu Lamps")).toBeNull();
  });

  it("names the block to the person who made it", () => {
    expect(blockedLine({ canMessage: false, myBlockId: "b1" }, "Osu Lamps")).toContain("You blocked Osu Lamps");
  });

  it("never tells the other side they were blocked", () => {
    expect(blockedLine({ canMessage: false, myBlockId: null }, "Osu Lamps")).toBe("Messages can’t be sent in this chat.");
  });
});
