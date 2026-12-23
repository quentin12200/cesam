// The action log stores a complete, validated snapshot before a heat is cancelled.
export const HEAT_CANCELLATION_TYPE = "CANCEL_CHALEUR";

function iso(value) {
  if (!(typeof value === "string" || value instanceof Date)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function readHeat(value) {
  if (!value || typeof value !== "object"
      || typeof value.id !== "string" || !value.id
      || typeof value.animalId !== "string" || !value.animalId
      || !(value.notes === null || typeof value.notes === "string")) return null;
  const date = iso(value.date), createdAt = iso(value.createdAt), updatedAt = iso(value.updatedAt);
  return date && createdAt && updatedAt
    ? { id:value.id, animalId:value.animalId, date, notes:value.notes, createdAt, updatedAt }
    : null;
}

export function heatCancellationStep(heat) {
  const snapshot = readHeat(heat);
  if (!snapshot) throw new Error("Chaleur invalide pour l'archivage");
  return { op:"create", model:"chaleur", data:snapshot };
}

export function readHeatCancellation(revertData) {
  try {
    const parsed = JSON.parse(revertData);
    if (!parsed || parsed.op !== "create" || parsed.model !== "chaleur") return null;
    return readHeat(parsed.data);
  } catch {
    return null;
  }
}
