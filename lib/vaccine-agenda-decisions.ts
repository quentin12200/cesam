import type { ActionAgenda } from "@/lib/vaccine-agenda";

export type EcheanceVaccinale = Pick<ActionAgenda, "animalId" | "etapeId" | "dateMin" | "dateMax" | "dateVelageReference">;

export const stockageEcheances = "cesam-lab-echeances-vaccinales";

export function cleEcheance(action: EcheanceVaccinale): string {
  return JSON.stringify([action.animalId, action.etapeId, action.dateMin, action.dateMax, action.dateVelageReference]);
}

export function lireDecisionsVaccinales(): Record<string, string> {
  const contenu = localStorage.getItem(stockageEcheances);
  const decisions: unknown = contenu ? JSON.parse(contenu) : {};
  if (!decisions || typeof decisions !== "object" || Array.isArray(decisions)) return {};
  return Object.fromEntries(Object.entries(decisions).filter(([, valeur]) => typeof valeur === "string"));
}

export function echeanceVisible(decision: string | undefined, aujourdHui: string): boolean {
  return !decision || (decision !== "ANNULEE" && decision <= aujourdHui);
}
