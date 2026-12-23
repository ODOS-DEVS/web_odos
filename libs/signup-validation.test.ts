import { describe, expect, it } from "vitest";
import { emailProblem, phoneProblem } from "./signup-validation";

describe("signup validation (UX-004)", () => {
  it("explains an invalid email", () => {
    expect(emailProblem("ama@example.com")).toBeNull();
    expect(emailProblem("ama@example")).toMatch(/doesn't look like/);
    expect(emailProblem(" ")).toMatch(/Enter/);
  });

  it("accepts Ghana numbers in the common forms and explains the rest", () => {
    expect(phoneProblem("")).toBeNull();
    expect(phoneProblem("024 123 4567")).toBeNull();
    expect(phoneProblem("+233241234567")).toBeNull();
    expect(phoneProblem("02412")).toMatch(/10-digit/);
  });
});
