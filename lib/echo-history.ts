export type EchoHistoryDay = { date: string; total: number; pleines: number; vides: number };

type ClosedRequest = {
  clotureeAt: Date | null;
  saillieId: string | null;
  animal: { id: string; reproductionEtatManuel: string | null; reproductionEtatModifieAt: Date | null };
};

function dayKey(date: Date | null) {
  return date?.toISOString().slice(0, 10);
}

export function isStandaloneEchoInRecap(request: ClosedRequest) {
  return request.saillieId === null ||
    (request.animal.reproductionEtatManuel === "ROUGE" &&
      request.animal.reproductionEtatModifieAt !== null &&
      dayKey(request.animal.reproductionEtatModifieAt) === dayKey(request.clotureeAt));
}

export function summarizeEchoHistory(
  gestations: { dateEcho: Date | null; resultatEcho: string | null; saillie: { animalId: string } }[],
  requests: ClosedRequest[],
  limit = 12,
): EchoHistoryDay[] {
  const byDay = new Map<string, { count: EchoHistoryDay; seen: Set<string> }>();
  function getDay(date: string) {
    const current = byDay.get(date) ?? { count: { date, total: 0, pleines: 0, vides: 0 }, seen: new Set<string>() };
    byDay.set(date, current);
    return current;
  }

  for (const gestation of gestations) {
    const date = dayKey(gestation.dateEcho);
    if (!date || (gestation.resultatEcho !== "PLEINE" && gestation.resultatEcho !== "VIDE")) continue;
    const day = getDay(date);
    day.seen.add(gestation.saillie.animalId);
    day.count.total++;
    if (gestation.resultatEcho === "PLEINE") day.count.pleines++;
    else day.count.vides++;
  }
  for (const request of requests) {
    const date = dayKey(request.clotureeAt);
    if (!date || !isStandaloneEchoInRecap(request)) continue;
    const day = getDay(date);
    if (day.seen.has(request.animal.id)) continue;
    day.seen.add(request.animal.id);
    day.count.total++;
    day.count.vides++;
  }

  return [...byDay.values()].map(({ count }) => count)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}
