import { expect, test } from "vitest";
import { askBudget } from "../src/ask-budget.js";

test("an explicit tool timeout is hard even when equal to the default", () => {
  expect(askBudget()).toEqual({ timeoutMs: 30000, waitForRecovery: true });
  expect(askBudget(30000)).toEqual({ timeoutMs: 30000, waitForRecovery: false });
  expect(askBudget(1000)).toEqual({ timeoutMs: 1000, waitForRecovery: false });
});
