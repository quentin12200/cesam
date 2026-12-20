export const terrainVaccinDecisionsStorageKey = "cesam-lab-echeances-vaccinales";

export function terrainVaccinDecisionKey(action: {
  animalId: string; etapeId: string; dateMin: Date; dateMax: Date; dateVelageReference: Date | null;
}) {
  return JSON.stringify([action.animalId, action.etapeId, action.dateMin, action.dateMax, action.dateVelageReference]);
}

export function lireDecisionsVaccinalesTerrain() {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(terrainVaccinDecisionsStorageKey) ?? "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export function echeanceTerrainVisible(decisions: Record<string, unknown>, key: string, date = new Date()) {
  const decision = decisions[key];
  const localDay = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  if (decision === "ANNULEE") return false;
  return typeof decision !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(decision) || decision <= localDay;
}

