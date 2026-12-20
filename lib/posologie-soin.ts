import { normaliserUniteDose } from "./dose-units.ts";
import { formatDoseBase } from "./medicament-categories.ts";
import { normaliserVoiesCollage } from "./ordonnance-collage-reperes.ts";

export type ReglePosologie = {
  dose: number | null;
  unite: string | null;
  doseBase: string | null;
  voie: string | null;
  statut: string;
  indicationMotif: string | null;
  categorieAnimaux?: string | null;
  agePoidsConcerne?: string | null;
  precautions?: string | null;
};

const UNITES_PRODUIT = new Set(["ml", "L", "dose", "comprimé", "bolus", "sachet", "seringue", "ampoule", "goutte"]);
const validite = (dose: number | null): dose is number => typeof dose === "number" && Number.isFinite(dose) && dose > 0;
const nombre = (value: number) => value.toLocaleString("fr-FR", { maximumSignificantDigits: 16 });

export function libelleBasePosologie(base: string | null): string | null {
  const texte = base?.trim();
  if (!texte) return null;
  const cle = texte.toUpperCase();
  if (cle === "ANIMAL" || cle === "PAR ANIMAL") return "par animal";
  if (cle === "KG" || cle === "PAR KG") return "par kg";
  const poids = cle.match(/^(?:(?:PAR|POUR)\s+)?(\d+(?:[.,]\d+)?)\s*KG$/);
  if (poids && Number(poids[1].replace(",", ".")) > 0) return `par ${poids[1].replace(".", ",")} kg`;
  return formatDoseBase(cle);
}

export function lirePosologiePratique(regle: ReglePosologie): string | null {
  const unite = normaliserUniteDose(regle.unite);
  const base = libelleBasePosologie(regle.doseBase);
  if (!validite(regle.dose) || !base || !UNITES_PRODUIT.has(unite)) return null;
  return `${nombre(regle.dose)} ${unite === "ml" ? "mL" : unite} ${base}`;
}

// Garde-fou déjà présent dans le formulaire : la fiche doit être rectifiée
// avant que sa posologie puisse servir de proposition.
export function fichePosologieIncoherente(medicament: { nom: string; dci: string | null }) {
  return medicament.nom.trim().toUpperCase() === "TOLFINE" && !/tolf[ée]nam/i.test(medicament.dci ?? "");
}

export function doseFixeSoin(regles: readonly ReglePosologie[], voie: string, provisoire = false) {
  if (provisoire || regles.length !== 1) return null;
  const r = regles[0];
  const voieValidee = normaliserVoiesCollage(r.voie);
  if (r.statut !== "VALIDE" || libelleBasePosologie(r.doseBase) !== "par animal"
    || r.indicationMotif?.trim() || r.categorieAnimaux?.trim() || r.agePoidsConcerne?.trim()
    || !voieValidee || voieValidee.includes("/") || voieValidee === "AUTRE"
    || normaliserVoiesCollage(voie) !== voieValidee
    || !validite(r.dose) || !lirePosologiePratique(r)) return null;
  return { dose: String(r.dose), unite: normaliserUniteDose(r.unite) };
}

/**
 * Raccourci vaccinal : une mention telle que « IM » dans une note héritée peut répéter
 * la voie, sans être une condition clinique. Les autres garde-fous du formulaire restent inchangés.
 */
export function doseFixeVaccinFiche(regles: readonly ReglePosologie[], voie: string, provisoire = false) {
  if (provisoire || regles.length !== 1 || regles[0].precautions?.trim()) return null;
  const r = regles[0];
  const voieChoisie = normaliserVoiesCollage(voie);
  const retirerRepetitionVoie = (texte?: string | null) => {
    const code = texte?.trim().toUpperCase();
    // Liste fermée : ne jamais enlever une phrase, un site d’injection ou une condition.
    return code && /^(IM|SC|IV|PO|IN|NASALE|POUR_ON)$/.test(code)
      && normaliserVoiesCollage(code) === voieChoisie ? null : texte;
  };
  return doseFixeSoin([{
    ...r,
    indicationMotif: retirerRepetitionVoie(r.indicationMotif) ?? null,
    categorieAnimaux: retirerRepetitionVoie(r.categorieAnimaux),
    agePoidsConcerne: retirerRepetitionVoie(r.agePoidsConcerne),
  }], voie);
}

export function voieProposeeSoin(regles: readonly ReglePosologie[], voieCatalogue: string | null) {
  const valides = regles.filter(r => r.statut === "VALIDE");
  const voies = valides.length ? valides.map(r => normaliserVoiesCollage(r.voie)) : [normaliserVoiesCollage(voieCatalogue)];
  const voie = voies[0];
  return voie && !voie.includes("/") && voies.every(v => v === voie) ? voie : "";
}
