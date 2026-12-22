import { normalizeSearch } from "./fuzzy-search.ts";

type DateValue = Date | null | undefined;
type EchoAnimal = { nutrav: string; nobovi: string | null };
type HistoricalEcho = { dateEcho: DateValue; resultatEcho: string | null; saillie: { animalId: string; animal: EchoAnimal } };
type HistoricalRequest = {
  clotureeAt: DateValue;
  saillieId: string | null;
  animal: EchoAnimal & { id: string; reproductionEtatManuel: string | null; reproductionEtatModifieAt: DateValue };
};

function dayOf(date: DateValue): string | null {
  return date && Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

// Same eligibility as the individual daily recap: a closed standalone request
// can represent a negative result, but a normal closed request is not proof of one.
export function isStandaloneEchoRequestOnDay(request: HistoricalRequest, day: string) {
  return dayOf(request.clotureeAt) === day && (
    request.saillieId === null ||
    (request.animal.reproductionEtatManuel === "ROUGE" && dayOf(request.animal.reproductionEtatModifieAt) === day)
  );
}

export type EchoHistoryAnimal = { number: string; name: string | null; result: "PLEINE" | "VIDE" };
export type EchoHistoryDay = { date: string; total: number; pleines: number; vides: number; animals: EchoHistoryAnimal[] };

export function matchesEchoAnimal(animal: { number: string; name: string | null }, query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  return normalizeSearch(animal.number).includes(q) || normalizeSearch(animal.name ?? "").includes(q);
}

export function filterEchoHistoryDays(days: EchoHistoryDay[], query: string): EchoHistoryDay[] {
  return normalizeSearch(query) ? days.filter(day => day.animals.some(animal => matchesEchoAnimal(animal, query))) : days;
}

export function buildEchoHistoryDays(gestations: HistoricalEcho[], requests: HistoricalRequest[]): EchoHistoryDay[] {
  const days = new Map<string, { recap: EchoHistoryDay; animalIds: Set<string> }>();
  const getDay = (date: string) => {
    let entry = days.get(date);
    if (!entry) {
      entry = { recap: { date, total: 0, pleines: 0, vides: 0, animals: [] }, animalIds: new Set<string>() };
      days.set(date, entry);
    }
    return entry;
  };
  for (const gestation of gestations) {
    const date = dayOf(gestation.dateEcho);
    if (!date || (gestation.resultatEcho !== "PLEINE" && gestation.resultatEcho !== "VIDE")) continue;
    const entry = getDay(date);
    entry.animalIds.add(gestation.saillie.animalId);
    entry.recap.total++;
    entry.recap.animals.push({ number: gestation.saillie.animal.nutrav, name: gestation.saillie.animal.nobovi, result: gestation.resultatEcho });
    if (gestation.resultatEcho === "PLEINE") entry.recap.pleines++;
    else entry.recap.vides++;
  }
  for (const request of requests) {
    const date = dayOf(request.clotureeAt);
    if (!date || !isStandaloneEchoRequestOnDay(request, date)) continue;
    const entry = getDay(date);
    if (entry.animalIds.has(request.animal.id)) continue;
    entry.animalIds.add(request.animal.id);
    entry.recap.total++;
    entry.recap.vides++;
    entry.recap.animals.push({ number: request.animal.nutrav, name: request.animal.nobovi, result: "VIDE" });
  }
  return [...days.values()].map(({ recap }) => recap).sort((a, b) => b.date.localeCompare(a.date));
}
