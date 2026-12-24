/**
 * Keep recorded clinical context, never infer a diagnosis from a medicine.
 * @param {string | null | undefined} motif
 * @param {{ type?: string | null, symptomes?: { libelle: string }[], description?: string | null } | undefined} evenement
 * @returns {string | undefined}
 */
export function motifTraitementFrise(motif, evenement) {
  const clean = (/** @type {string | null | undefined} */ value) => (value ?? "").trim().replace(/\s+/g, " ");
  const key = (/** @type {string} */ value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const generiques = new Set(["traitement", "traitement seul", "medicament", "medicament seul", "soin", "autre", "evenement sanitaire", "observation"]);
  const values = [clean(motif), ...(evenement?.symptomes ?? []).map(s => clean(s.libelle))];
  if (!values.slice(1).some(v => v && !generiques.has(key(v)))) values.push(clean(evenement?.type));
  const distinct = new Map();
  for (const value of values) {
    const normalized = key(value);
    if (value && !generiques.has(normalized) && !distinct.has(normalized)) distinct.set(normalized, value);
  }
  if (distinct.size) return "Motif : " + [...distinct.values()].join(" · ");
  const note = clean(evenement?.description);
  return note ? "Note : " + note : undefined;
}
