export const TRIAL_ENTRY_LIMIT = 5;

export const TRIAL_LIMIT_EVENT = "vetron:trial-limit";

export function openProFeatureModal(moduleLabel: string): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(TRIAL_LIMIT_EVENT, { detail: { moduleLabel, mode: "pro" } }),
    );
  }
}

/**
 * Checks whether a 7-day trial user has reached the 5-entry limit for a module.
 * Returns `true` if the action should be blocked and opens the global trial-limit modal.
 */
export function isTrialLimitReached(
  currentCount: number,
  moduleLabel: string,
  planStatus?: string,
): boolean {
  if (planStatus === "ACTIVE") return false;
  if (currentCount < TRIAL_ENTRY_LIMIT) return false;

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(TRIAL_LIMIT_EVENT, { detail: { moduleLabel, mode: "limit" } }),
    );
  }
  return true;
}
