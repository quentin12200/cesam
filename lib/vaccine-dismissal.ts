import type { ActionAgenda } from "./vaccine-agenda";

export const DISMISSAL_KEY = "cesam:vaccins:echeances-annulees:v1";

export function cleAnnulation(a: ActionAgenda): string {
  return JSON.stringify([a.animalId, a.medicamentId, a.protocoleId, a.etapeId, a.dateMin, a.dateMax, a.dateVelageReference]);
}

export function lireAnnulations(raw: string | null): Set<string> {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return new Set(Array.isArray(value) ? value.filter((key): key is string => typeof key === "string") : []);
  } catch {
    return new Set();
  }
}

export function filtrerEcheances(actions: ActionAgenda[], annulations: ReadonlySet<string>) {
  return actions.filter((action) => !annulations.has(cleAnnulation(action)));
}
