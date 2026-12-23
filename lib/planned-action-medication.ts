import { isPlannedEchoAction } from "./animal-planned-echo-actions.ts";
import { normEcho } from "./echo-session-extras.ts";
import { withReturnTo } from "./origin-navigation.ts";

type PlannedEvent = { id: string; type: string; categorie: string | null; resolu: boolean };
type Medication = { id: string; nom: string };

export function plannedMedicationName(type: string): string {
  return normalizedMedicationName(normEcho(type).replace(/^action a prevoir\s*:\s*/, "").replace(/\s+a prevoir$/, "").trim());
}

function normalizedMedicationName(name: string) {
  const clean = normEcho(name);
  return clean.replace(/^metrabol(e)?(?=$|[\s\-])/,"metrabol");
}

export function matchPlannedMedication<T extends Medication>(type: string, medicines: T[]): T | null {
  const name = normalizedMedicationName(plannedMedicationName(type));
  if (!name || name === "a reverifier" || name === "bolus") return null;
  const exact = medicines.filter(med => normalizedMedicationName(med.nom) === name);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  // Only a unique name-prefix with a real word boundary (not a fuzzy match).
  const extended = medicines.filter(med => {
    const candidate = normalizedMedicationName(med.nom);
    return candidate.startsWith(name) && /^[\s(\-]/.test(candidate.slice(name.length));
  });
  return extended.length === 1 ? extended[0] : null;
}

export function opensPlannedMedication(event: PlannedEvent, medicines: Medication[]) {
  if (event.resolu || !isPlannedEchoAction(event)) return false;
  const name = normalizedMedicationName(plannedMedicationName(event.type));
  return ["estrumate","metrabol","bolus"].includes(name) || !!matchPlannedMedication(event.type, medicines);
}

export function plannedMedicationHref(id: string, returnTo: string) {
  return withReturnTo("/sanitaire/traitement-planifie/" + encodeURIComponent(id), returnTo);
}
