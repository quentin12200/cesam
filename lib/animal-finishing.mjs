const calendrier = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

/** @param {Date} date */
export function jourEngraissement(date) {
  return calendrier.format(date);
}

/** @param {unknown} valeur @returns {valeur is string} */
export function dateEngraissementValide(valeur) {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const date = new Date(valeur + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === valeur;
}

/** @param {string} debut @param {string | null} fin */
export function dureeEngraissement(debut, fin) {
  if (!fin || fin < debut) return null;
  return (Date.parse(fin) - Date.parse(debut)) / 86400000;
}

/** @typedef {{ id: string, jour: string, confirme: boolean, motif?: string }} Debut */
/** @typedef {{ id: string, createdAt: Date, revertData: string }} Trace */

/**
 * Les traces sont lues de la plus récente à la plus ancienne. Chaque changement
 * de catégorie permet de remonter au cycle précédent.
 * @param {{ id: string, nutrav: string, categorie: string | null }} animal
 * @param {Trace[]} traces
 */
export function lireEngraissement(animal, traces) {
  /** @type {Debut[]} historique */
  const historique = [];
  /** @type {{ id: string, jour: string, motif?: string }[]} */
  const decisions = [];
  /** @type {{ debut: Debut | null } | null} */
  let cycle = animal.categorie === "ENGRAISSEMENT" ? { debut: null } : null;
  const dernierCycle = cycle;
  let categorie = animal.categorie;

  for (const trace of traces) {
    let etapes;
    try { etapes = JSON.parse(trace.revertData); } catch { continue; }
    if (!Array.isArray(etapes)) continue;
    for (const etape of etapes) {
      if (etape?.op !== "update" || etape.model !== "animal" ||
          (etape.where?.id !== animal.id && etape.where?.nutrav !== animal.nutrav)) continue;

      const conduite = etape.conduite;
      const motif = typeof conduite?.motif === "string" && conduite.motif.trim() ? conduite.motif.trim() : undefined;
      if (conduite?.type === "a_engraisser" && dateEngraissementValide(conduite.jour)) {
        decisions.push({ id: trace.id, jour: conduite.jour, ...(motif ? { motif } : {}) });
      }
      if (conduite?.type === "engraissement" && dateEngraissementValide(conduite.jour)) {
        const debut = { id: trace.id, jour: conduite.jour, confirme: true, ...(motif ? { motif } : {}) };
        if (cycle) {
          cycle.debut ??= debut;
          // Une correction de date ne doit pas faire disparaître le motif initial de ce cycle.
          if (motif && !cycle.debut.motif) cycle.debut.motif = motif;
        } else if (!conduite.correction) historique.push(debut);
      }

      if (!etape.data || !Object.hasOwn(etape.data, "categorie") || etape.data.categorie === categorie) continue;
      if (cycle) {
        cycle.debut ??= { id: trace.id, jour: jourEngraissement(trace.createdAt), confirme: false };
        if (cycle.debut.confirme) historique.push(cycle.debut);
      }
      categorie = etape.data.categorie;
      cycle = categorie === "ENGRAISSEMENT" ? { debut: null } : null;
    }
  }

  if (cycle?.debut?.confirme) historique.push(cycle.debut);
  return {
    debut: dernierCycle?.debut ?? null,
    decisions,
    historique: historique.filter((debut, index) => historique.findIndex(({ jour }) => jour === debut.jour) === index),
  };
}

/** @param {{ categorie: string | null, statut: string }} animal
 * @param {unknown} nouvelleCategorie
 * @param {unknown} nouveauStatut
 * @param {Date} date
 */
export function marqueurEntreeEngraissement(animal, nouvelleCategorie, nouveauStatut, date) {
  return animal.statut === "ACTIF" && (nouveauStatut ?? animal.statut) === "ACTIF"
    && animal.categorie !== "ENGRAISSEMENT" && nouvelleCategorie === "ENGRAISSEMENT"
    ? { type: "engraissement", jour: jourEngraissement(date) } : undefined;
}

/** @param {{ categorie: string | null, statut: string }} animal
 * @param {unknown} nouvelleCategorie @param {unknown} nouveauStatut
 * @param {Date} date @param {string} [motif]
 */
export function marqueurClassementEngraissement(animal, nouvelleCategorie, nouveauStatut, date, motif) {
  const entree = marqueurEntreeEngraissement(animal, nouvelleCategorie, nouveauStatut, date);
  const marqueur = entree ?? (animal.statut === "ACTIF" && (nouveauStatut ?? animal.statut) === "ACTIF"
    && animal.categorie !== "A_ENGRAISSER" && nouvelleCategorie === "A_ENGRAISSER"
    ? { type: "a_engraisser", jour: jourEngraissement(date) } : undefined);
  return marqueur ? { ...marqueur, ...(motif?.trim() ? { motif: motif.trim() } : {}) } : undefined;
}
