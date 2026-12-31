import { describe, expect, it } from "vitest";
import { placeNameProblem, tidyPlaceName } from "./place-name";

// The same cases as the API's tests/test_custom_towns.py.
const kept: [string, string][] = [
  ["Agbozume", "Agbozume"],
  ["  Ada   (Foah) ", "Ada (Foah)"],
  ["Teshie-Nungua", "Teshie-Nungua"],
  ["St. John's, Community 18/19", "St. John's, Community 18/19"],
  ["Ɔdɔ Kɛse", "Ɔdɔ Kɛse"],
  ["Ada\nFoah", "Ada Foah"],
  ["Ho\u200b\u202eHoe", "HoHoe"],
];
const refused = ["", "  ", "A", "12345", "...", "<b>Ho</b>", "https://evil.com", "www.evil", "prize.shop", "Ho 🎁", "=SUM(A1)", "Ho; drop", "{{7*7}}", "\u200b\u200b", "a".repeat(81)];

describe("a town typed by hand", () => {
  it.each(kept)("keeps %j", (typed, name) => {
    expect(placeNameProblem(typed)).toBeNull();
    expect(tidyPlaceName(typed)).toBe(name);
  });
  it.each(refused)("refuses %j", (typed) => expect(placeNameProblem(typed)).not.toBeNull());
});
