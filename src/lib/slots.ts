const DEFAULT_OPEN_MINUTES = 6 * 60;
const DEFAULT_CLOSE_MINUTES = 21 * 60;

const CANDIDATE_WINDOWS: { startMinutes: number; label: string }[] = [
  { startMinutes: 7 * 60, label: "07:00–07:30" },
  { startMinutes: 8 * 60, label: "08:00–08:30" },
  { startMinutes: 9 * 60, label: "09:00–09:30" },
  { startMinutes: 10 * 60, label: "10:00–10:30" },
  { startMinutes: 12 * 60, label: "12:00–12:30" },
  { startMinutes: 13 * 60 + 30, label: "13:30–14:00" },
  { startMinutes: 14 * 60 + 30, label: "14:30–15:00" },
  { startMinutes: 16 * 60, label: "16:00–16:30" },
  { startMinutes: 17 * 60, label: "17:00–17:30" },
  { startMinutes: 18 * 60, label: "18:00–18:30" },
  { startMinutes: 19 * 60, label: "19:00–19:30" },
  { startMinutes: 20 * 60, label: "20:00–20:30" },
  { startMinutes: 20 * 60 + 30, label: "20:30–21:00" },
];

/** Parses `"HH:MM – HH:MM"` store hours into minute offsets from midnight. */
export function parseOpenHoursRange(openHours?: string): {
  openMinutes: number;
  closeMinutes: number;
} {
  if (!openHours) {
    return { openMinutes: DEFAULT_OPEN_MINUTES, closeMinutes: DEFAULT_CLOSE_MINUTES };
  }
  const match = openHours.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!match) {
    return { openMinutes: DEFAULT_OPEN_MINUTES, closeMinutes: DEFAULT_CLOSE_MINUTES };
  }
  const openMinutes = Number(match[1]) * 60 + Number(match[2]);
  const closeMinutes = Number(match[3]) * 60 + Number(match[4]);
  if (closeMinutes <= openMinutes) {
    return { openMinutes: DEFAULT_OPEN_MINUTES, closeMinutes: DEFAULT_CLOSE_MINUTES };
  }
  return { openMinutes, closeMinutes };
}

/**
 * Returns today's pickup/delivery windows whose start is still in the future
 * after accounting for preparation/courier lead time and store closing hours.
 */
export function getAvailableTodaySlots(
  now: Date,
  leadMinutes: number,
  openHours?: string
): string[] {
  const { openMinutes, closeMinutes } = parseOpenHoursRange(openHours);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const earliestStart = nowMinutes + Math.max(0, leadMinutes);

  return CANDIDATE_WINDOWS.filter(
    (w) =>
      w.startMinutes >= openMinutes &&
      w.startMinutes + 30 <= closeMinutes &&
      w.startMinutes >= earliestStart
  ).map((w) => w.label);
}

/**
 * Returns true if an express pickup or delivery can still finish before store closing.
 */
export function isTodayExpressAvailable(
  now: Date,
  leadMinutes: number,
  openHours?: string
): boolean {
  const { closeMinutes } = parseOpenHoursRange(openHours);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes + Math.max(0, leadMinutes) <= closeMinutes;
}

/** Returns scheduled 30-minute windows for tomorrow within store opening hours. */
export function getTomorrowSlots(openHours?: string): string[] {
  const { openMinutes, closeMinutes } = parseOpenHoursRange(openHours);
  return CANDIDATE_WINDOWS.filter(
    (w) => w.startMinutes >= openMinutes && w.startMinutes + 30 <= closeMinutes
  )
    .slice(0, 9)
    .map((w) => w.label);
}
