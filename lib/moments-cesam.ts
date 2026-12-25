export type Moment = "noel" | "nouvel-an" | "flocon" | "hirondelle" | "fleur" | "feuille" | "vache" | "etoiles";

/** Deterministic civil calendar: no API, storage, timer or random hydration mismatch. */
export function momentDuJour(iso: string): Moment | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(iso + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  if (month === 12 && day >= 24 && day <= 26) return "noel";
  if ((month === 12 && day === 31) || (month === 1 && day === 1)) return "nouvel-an";
  const epochDay = Math.floor(date.getTime() / 86400000);
  const week = Math.floor(epochDay / 7);
  const slot = ((week * 3 + 2) % 7 + 7) % 7;
  const d = ((epochDay % 7) + 7) % 7;
  // Two nonconsecutive days a week, changing between weeks.
  if (d !== slot && d !== (slot + 3) % 7) return null;
  if (d !== slot) return week % 2 === 0 ? "vache" : "etoiles";
  if (month >= 3 && month <= 5) return "fleur";
  if (month >= 6 && month <= 8) return "hirondelle";
  if (month >= 9 && month <= 11) return "feuille";
  return "flocon";
}
