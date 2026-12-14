import type { SubscriptionFrequency, SubscriptionStatus } from "./types";

export const SUBSCRIPTION_WEEKDAYS = [
  "Poniedziałek",
  "Środa",
  "Piątek",
  "Sobota",
] as const;

export interface SubscriptionUpdatePatch {
  status?: SubscriptionStatus;
  frequency?: Exclude<SubscriptionFrequency, "once">;
  preferredWeekday?: string;
}

/**
 * Returns true if the subscription plan supports changing the preferred delivery/pickup weekday
 * (available only for longer cycles: biweekly and monthly).
 */
export function canChangeSubscriptionWeekday(
  frequency: Exclude<SubscriptionFrequency, "once">
): boolean {
  return frequency === "biweekly" || frequency === "monthly";
}

/**
 * Enforces subscription immutability: ongoing subscriptions cannot be cancelled,
 * paused, modified in frequency, or extended; only longer subscriptions
 * (biweekly/monthly) may update their preferred realization weekday while active.
 */
export function validateSubscriptionUpdate(
  currentStatus: SubscriptionStatus,
  currentFrequency: Exclude<SubscriptionFrequency, "once">,
  patch: SubscriptionUpdatePatch
): string {
  if (patch.status !== undefined || patch.frequency !== undefined) {
    throw new Error("Subskrypcji nie można modyfikować, anulować ani przedłużać.");
  }

  if (currentStatus !== "active") {
    throw new Error("Subskrypcja jest zakończona. Wykup nową subskrypcję.");
  }

  if (!canChangeSubscriptionWeekday(currentFrequency)) {
    throw new Error(
      "Zmiana dnia dostawy jest dostępna przy dłuższych subskrypcjach (co 2 tygodnie lub co miesiąc)."
    );
  }

  const nextWeekday = (patch.preferredWeekday ?? "").trim();
  if (
    !nextWeekday ||
    !SUBSCRIPTION_WEEKDAYS.includes(
      nextWeekday as (typeof SUBSCRIPTION_WEEKDAYS)[number]
    )
  ) {
    throw new Error("Wybierz prawidłowy dzień realizacji.");
  }

  return nextWeekday;
}
