/** The tool schema bounds explicit deadlines. Only the default can grow. */
export function askBudget(timeoutMs?: number) {
  return { timeoutMs: timeoutMs ?? 30_000, waitForRecovery: timeoutMs === undefined };
}
