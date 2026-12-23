import { safeReturnTo, withReturnTo } from "./origin-navigation.ts";
import { validEchoDate } from "./echo-session-extras.ts";

// The daily report API indexes recorded dates in UTC. Keep the same civil
// date key as the existing report, not a separately recalculated due date.
export function echoHistoryHref(date: Date, animal: string, origin: string) {
  const params = new URLSearchParams({ date: date.toISOString().slice(0, 10), animal });
  return withReturnTo("/reproduction/echographies?" + params, origin);
}

export function parseEchoHistoryPreset(date: string | null, animal: string | null, origin: string | null) {
  return {
    date: validEchoDate(date) ? date : null,
    animal: (animal ?? "").trim().slice(0, 100),
    returnTo: safeReturnTo(origin),
  };
}

// A link from a historical record must continue to display its exact date,
// even if later updates mean the stored daily report no longer lists it.
export function selectEchoHistoryDay(dates: { date: string }[], current: string | null, pinned: string | null) {
  return current && (current === pinned || dates.some(item => item.date === current))
    ? current : dates[0]?.date ?? null;
}
