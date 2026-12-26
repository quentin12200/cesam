/**
 * Voie + dose d'une étape vaccinale : la Pharmacie (préconisations du médicament) est la vérité,
 * le protocole ne fait que choisir une préconisation existante. Aucune valeur n'est inventée :
 * en cas d'ambiguïté la dose reste inconnue (« dose ? ») plutôt que devinée.
 */
import { normaliserUniteDose } from "./dose-units.ts";
import { voieCourte } from "./vaccine-table-presentation.ts";

export interface PreconisationAdministration {
  id: string;
  statut: string;
  voie: string | null;
  dose: number | null;
  unite: string | null;
  doseBase?: string | null;
  categorieAnimaux?: string | null;
  agePoidsConcerne?: string | null;
}

export interface AdministrationResolue {
  voie: string | null;
  dose: number | null;
  unite: string | null;
  preconisationId: string | null;
  source: "PRECONISATION_LIEE" | "PRECONISATION_UNIQUE" | "LIAISON" | "MEDICAMENT" | null;
  /** Plusieurs préconisations valides possibles et aucune ne s'impose : la dose reste à choisir. */
  ambigue: boolean;
}

const cle = (voie: string | null | undefined) => voieCourte(voie);

/**
 * Voies possibles d'un médicament, dérivées de ses préconisations validées (jamais inventées).
 * `Medicament.voie` n'est qu'un repli historique, utilisé seulement si aucune préconisation
 * ne porte de voie.
 */
export function voiesPossibles(preconisations: readonly Pick<PreconisationAdministration, "statut" | "voie">[], voieMedicament?: string | null): string[] {
  const voies = new Set<string>();
  for (const preconisation of preconisations) {
    const code = preconisation.statut === "VALIDE" ? cle(preconisation.voie) : null;
    if (code) voies.add(code);
  }
  if (voies.size === 0) {
    const legacy = cle(voieMedicament);
    if (legacy) voies.add(legacy);
  }
  return [...voies];
}

export function resoudreAdministrationEtape({
  preconisations,
  preconisationLieeId,
  voieLiaison,
  voieMedicament,
  uniteMedicament,
}: {
  preconisations: readonly PreconisationAdministration[];
  preconisationLieeId?: string | null;
  voieLiaison?: string | null;
  voieMedicament?: string | null;
  uniteMedicament?: string | null;
}): AdministrationResolue {
  const valides = preconisations.filter((item) => item.statut === "VALIDE");
  const liee = preconisationLieeId ? preconisations.find((item) => item.id === preconisationLieeId) ?? null : null;
  const voieDemandee = voieLiaison?.trim() || null;

  let choisie = liee;
  let source: AdministrationResolue["source"] = liee ? "PRECONISATION_LIEE" : null;
  let ambigue = false;
  if (!choisie) {
    // Une voie déjà choisie sur la liaison restreint le choix aux préconisations de cette voie.
    const parVoie = voieDemandee ? valides.filter((item) => cle(item.voie) === cle(voieDemandee)) : [];
    const pool = parVoie.length > 0 ? parVoie : valides;
    const dosees = pool.filter((item) => item.dose != null);
    const distinctes = new Map(dosees.map((item) => [`${cle(item.voie)}|${item.dose}|${item.unite ?? ""}`, item]));
    if (distinctes.size === 1) choisie = [...distinctes.values()][0];
    else if (distinctes.size === 0 && pool.length === 1) choisie = pool[0];
    else ambigue = pool.length > 1;
    if (choisie) source = "PRECONISATION_UNIQUE";
  }

  const voiesValides = new Set(valides.map((item) => cle(item.voie)).filter(Boolean));
  const voieUnique = voiesValides.size === 1 ? valides.find((item) => cle(item.voie))?.voie ?? null : null;
  let voie: string | null = choisie?.voie?.trim() || null;
  if (!voie && voieDemandee) { voie = voieDemandee; source = source ?? "LIAISON"; }
  if (!voie && voieUnique) voie = voieUnique;
  if (!voie && voieMedicament?.trim()) { voie = voieMedicament.trim(); source = source ?? "MEDICAMENT"; }

  return {
    voie,
    dose: choisie?.dose ?? null,
    unite: choisie?.unite || uniteMedicament || null,
    preconisationId: choisie?.id ?? null,
    source,
    ambigue: ambigue && choisie == null,
  };
}

/** Le tableau peut sauter le formulaire seulement pour une dose validée, complète et non ambiguë. */
export function dosePharmacieValidee(options: Parameters<typeof resoudreAdministrationEtape>[0]) {
  const voie = cle(options.voieLiaison);
  const a = resoudreAdministrationEtape(options);
  const valides = options.preconisations.filter((p) => p.statut === "VALIDE" && (!voie || cle(p.voie) === voie));
  const choisie = valides.find((p) => p.id === a.preconisationId);
  const unite = normaliserUniteDose(choisie?.unite);
  const nonLieeAmbigue = !options.preconisationLieeId && valides.some((p) =>
    cle(p.voie) !== cle(choisie?.voie) || p.dose !== choisie?.dose || normaliserUniteDose(p.unite) !== unite ||
    p.doseBase !== "ANIMAL" || p.categorieAnimaux?.trim() || p.agePoidsConcerne?.trim());
  return (!options.preconisationLieeId || a.preconisationId === options.preconisationLieeId) && choisie?.doseBase === "ANIMAL" && choisie.voie && cle(choisie.voie) && !a.ambigue && !nonLieeAmbigue &&
    choisie.dose != null && Number.isFinite(choisie.dose) && choisie.dose > 0 && unite
    ? { voie: choisie.voie, dose: choisie.dose, unite }
    : null;
}


/** Une seule posologie vérifiée et cohérente, mais avec un contexte non relié au
 * protocole : elle peut préremplir le formulaire, jamais déclencher une validation
 * automatique. Le contexte est montré à l'utilisateur qui confirme la dose réelle. */
export type PropositionDoseVaccinale = { voie: string; dose: number; uniteDosage: string; contexte: string };
export function propositionDosePharmacie(options: Parameters<typeof resoudreAdministrationEtape>[0]): PropositionDoseVaccinale | null {
  if (options.preconisationLieeId || dosePharmacieValidee(options)) return null;
  const voie = cle(options.voieLiaison || options.voieMedicament);
  const valides = options.preconisations.filter(p => p.statut === "VALIDE" && (!voie || cle(p.voie) === voie));
  if (valides.length !== 1) return null;
  const p = valides[0];
  const uniteDosage = normaliserUniteDose(p.unite);
  if (p.doseBase !== "ANIMAL" || !p.voie || !cle(p.voie) || p.dose == null || !Number.isFinite(p.dose) || p.dose <= 0 || !uniteDosage) return null;
  return { voie: p.voie, dose: p.dose, uniteDosage, contexte: [p.categorieAnimaux?.trim(), p.agePoidsConcerne?.trim()].filter(Boolean).join(" · ") };
}
