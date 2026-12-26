import { addMonths, differenceInCalendarDays, differenceInCalendarMonths } from "date-fns";

export type StatutCelluleVaccinale = "FAIT" | "BIENTOT" | "A_FAIRE" | "EN_RETARD" | "PREVU" | "VIDE";

/** Codes visuels communs au tableau et à l'Agenda ; le texte reste toujours explicite. */
export const classeStatutVaccinal: Record<StatutCelluleVaccinale, string> = {
  FAIT: "border-green-700 bg-green-100 text-green-950",
  PREVU: "border-slate-300 bg-slate-50 text-slate-700",
  BIENTOT: "border-yellow-600 bg-yellow-100 text-yellow-950",
  A_FAIRE: "border-orange-700 bg-orange-100 text-orange-950",
  EN_RETARD: "border-red-800 bg-red-100 text-red-950",
  VIDE: "border-gray-300 bg-gray-50 text-gray-700",
};

export interface CelluleVaccinaleTri {
  sansDateLimite?: boolean;
  statut: StatutCelluleVaccinale;
  date: string | null;
  fenetre?: { debut: string; fin: string } | null;
  prochaine?: { statut: "BIENTOT" | "A_FAIRE" | "EN_RETARD" | "PREVU"; date: string; fenetre: { debut: string; fin: string } } | null;
  aValider?: boolean;
  horsProgramme?: boolean;
  motifSansEcheance?: "HORS_CIBLE" | "ACQUIS_SANS_PREUVE" | "CALCUL_A_CONFIRMER";
}

/** Les alertes suivent les médicaments des sous-colonnes, pas un ancien nom de protocole. */
export function nomControleVaccinal(nom: string): string {
  const crypto = /\bCRYPTIUM\b/i.test(nom);
  const rota = /\bROTAVEC\b/i.test(nom);
  if (crypto && rota || rota && /\bCRYPTO\b/i.test(nom)) return nom;
  return crypto ? "Cryptium" : rota ? "Rotavec" : nom;
}

export function nomsControleBlocVaccinal(bloc: { nom: string; sousColonnes: readonly { medicamentNom: string | null }[] }): string[] {
  const medicaments = bloc.sousColonnes.map(e => e.medicamentNom?.trim()).filter((nom): nom is string => Boolean(nom));
  return [...new Set((medicaments.length ? medicaments : [bloc.nom]).map(nomControleVaccinal))];
}

export interface AlerteVaccinaleTri {
  motif: "RETARD" | "FIN_PROCHE" | "VELAGE_SANS_TRACE" | "HORS_FENETRE" | "TRACE_MANQUANTE" | "A_VERIFIER" | "A_PREVOIR";
  debut?: string;
  limite: string | null;
  velage: string | null;
}

// Une clé de présentation ne crée ni ne modifie une échéance. Elle ne sert qu'au tri.
export interface PrioriteVaccinale {
  rang: number;
  jour: number;
}

const sansDate = Number.POSITIVE_INFINITY;
const formatJourParis = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" });
const jourVaccinal = (date?: string | null): number => {
  if (!date || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(date)) return sansDate;
  const valeur = Date.parse(date);
  if (!Number.isFinite(valeur)) return sansDate;
  const jour = date.length === 10 ? date : formatJourParis.format(new Date(valeur));
  const minuit = Date.parse(jour);
  if (new Date(minuit).toISOString().slice(0, 10) !== jour) return sansDate;
  return minuit / 86_400_000;
};

export function comparerPrioritesVaccinales(a: PrioriteVaccinale, b: PrioriteVaccinale): number {
  if (a.rang !== b.rang) return a.rang - b.rang;
  return a.jour === b.jour ? 0 : a.jour < b.jour ? -1 : 1;
}

function prioriteCellule(cellule: CelluleVaccinaleTri | undefined, aujourdHui: number): PrioriteVaccinale {
  if (!cellule) return { rang: 6, jour: sansDate };
  // Un ancien acte ambigu ou un calcul non justifié réclame un contrôle, pas une injection.
  if (cellule.aValider || cellule.horsProgramme || cellule.motifSansEcheance === "ACQUIS_SANS_PREUVE" || cellule.motifSansEcheance === "CALCUL_A_CONFIRMER") {
    return { rang: 4, jour: sansDate };
  }
  // Un fait antérieur n'occulte pas la prochaine échéance de cette même case.
  const active = cellule.statut === "FAIT" && cellule.prochaine ? cellule.prochaine : cellule;
  const limite = jourVaccinal(active.fenetre?.fin ?? active.date);
  const debut = jourVaccinal(active.fenetre?.debut ?? active.date);
  if (active.statut === "EN_RETARD") return { rang: 0, jour: limite };
  if (active.statut === "A_FAIRE") {
    // Le statut reste celui du moteur sanitaire : seule la fin proche modifie le rang visuel.
    const restant = limite - aujourdHui;
    const rang = !cellule.sansDateLimite && active.fenetre && restant >= 0 && restant <= 3 ? 1 : 2;
    return { rang, jour: limite };
  }
  if (active.statut === "BIENTOT" || active.statut === "PREVU") return { rang: 3, jour: debut };
  return { rang: active.statut === "FAIT" ? 5 : 6, jour: sansDate };
}

function prioriteAlerte(alerte: AlerteVaccinaleTri): PrioriteVaccinale {
  const rang = alerte.motif === "FIN_PROCHE" ? 1
    : alerte.motif === "TRACE_MANQUANTE" ? 2
    : alerte.motif === "A_PREVOIR" ? 3 : alerte.motif === "RETARD" && !alerte.velage ? 0 : 4;
  const date = rang === 3 ? alerte.debut : alerte.limite ?? alerte.velage;
  return { rang, jour: jourVaccinal(date) };
}

/** Priorité la plus haute parmi les cellules affichées et les alertes indépendantes.
 * Les alertes restent prises en compte si le moteur n'a produit aucune échéance visible. */
export function prioriteVaccinaleLigne(
  cellules: readonly (CelluleVaccinaleTri | undefined)[],
  alertes: readonly AlerteVaccinaleTri[] = [],
  reference = formatJourParis.format(new Date()),
): PrioriteVaccinale {
  const aujourdHui = jourVaccinal(reference);
  let meilleure: PrioriteVaccinale = { rang: 6, jour: sansDate };
  for (const priorite of [...cellules.map(c => prioriteCellule(c, aujourdHui)), ...alertes.map(prioriteAlerte)]) {
    if (comparerPrioritesVaccinales(priorite, meilleure) < 0) meilleure = priorite;
  }
  return meilleure;
}

export function comparerUrgenceVaccinale(a?: CelluleVaccinaleTri, b?: CelluleVaccinaleTri, reference = formatJourParis.format(new Date())): number {
  return comparerPrioritesVaccinales(prioriteVaccinaleLigne([a], [], reference), prioriteVaccinaleLigne([b], [], reference));
}

/** Comptage de lignes uniques déjà filtrées par le tableau, un seul rang par animal. */
export function resumerPrioritesVaccinales(priorites: readonly PrioriteVaccinale[], reference = formatJourParis.format(new Date())) {
  const compte = { enRetard: 0, finProche: 0, aFaire: 0, bientot: 0, aPrevoir: 0, aVerifier: 0 };
  const aujourdHui = jourVaccinal(reference);
  for (const priorite of priorites) {
    if (priorite.rang === 0) compte.enRetard++;
    else if (priorite.rang === 1) compte.finProche++;
    else if (priorite.rang === 2) compte.aFaire++;
    else if (priorite.rang === 3) priorite.jour - aujourdHui <= 7 ? compte.bientot++ : compte.aPrevoir++;
    else if (priorite.rang === 4) compte.aVerifier++;
  }
  return compte;
}

/** Le contrôle indépendant ne doit pas répéter une échéance déjà visible et concordante.
 * Un vêlage passé, un acte hors fenêtre ou un calcul bloqué restent signalés. */
export function alerteDejaPresentee(alerte: AlerteVaccinaleTri, cellules: readonly (CelluleVaccinaleTri | undefined)[]): boolean {
  if (alerte.velage || alerte.motif === "HORS_FENETRE" || alerte.motif === "A_VERIFIER") return false;
  return cellules.some(c => {
    if (!c || c.aValider) return false;
    const active = c.statut === "FAIT" && c.prochaine ? c.prochaine : c;
    if (!active.fenetre) return false;
    const debut = jourVaccinal(active.fenetre.debut), fin = jourVaccinal(active.fenetre.fin);
    if (alerte.motif === "A_PREVOIR") return (active.statut === "PREVU" || active.statut === "BIENTOT") && debut === jourVaccinal(alerte.debut) && fin === jourVaccinal(alerte.limite);
    if (alerte.motif === "RETARD") return active.statut === "EN_RETARD" && fin === jourVaccinal(alerte.limite);
    return (alerte.motif === "FIN_PROCHE" || alerte.motif === "TRACE_MANQUANTE") && active.statut === "A_FAIRE" && fin === jourVaccinal(alerte.limite);
  });
}

export function finFenetreProche(statut: StatutCelluleVaccinale, fin: string, reference = formatJourParis.format(new Date())): boolean {
  const restant = jourVaccinal(fin)-jourVaccinal(reference);
  return statut === "A_FAIRE" && restant >= 0 && restant <= 3;
}

export function comparerUrgenceVaccinaleLigne(a: PrioriteVaccinale, b: PrioriteVaccinale): number {
  return comparerPrioritesVaccinales(a, b);
}

/** Tri chronologique strict d'une colonne vaccinale : échéances valides d'abord,
 * dates absentes ou invalides à la fin, indépendamment du statut sanitaire. */
export function comparerEcheanceVaccinale(a?: CelluleVaccinaleTri, b?: CelluleVaccinaleTri, signe: 1 | -1 = 1): number {
  const temps = (cellule?: CelluleVaccinaleTri): number => {
    if (!cellule?.date || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(cellule.date)) return Number.POSITIVE_INFINITY;
    const valeur = Date.parse(cellule.date);
    return Number.isFinite(valeur) ? valeur : Number.POSITIVE_INFINITY;
  };
  const dateA = temps(a);
  const dateB = temps(b);
  if (dateA === dateB) return 0;
  if (dateA === Number.POSITIVE_INFINITY) return 1;
  if (dateB === Number.POSITIVE_INFINITY) return -1;
  return (dateA < dateB ? -1 : 1) * signe;
}

export function formatTempsAvantVelage(dateVelagePrevue: string | Date, dateReference = new Date()): string {
  const velage = typeof dateVelagePrevue === "string" ? new Date(dateVelagePrevue) : dateVelagePrevue;
  const jours = differenceInCalendarDays(velage, dateReference);
  if (jours < 0) return `J+${Math.abs(jours)}`;
  if (jours < 30) return `J-${jours}`;

  const mois = Math.max(1, differenceInCalendarMonths(velage, dateReference));
  const joursRestants = Math.max(0, differenceInCalendarDays(velage, addMonths(dateReference, mois)));
  return joursRestants > 0 ? `${mois} m ${joursRestants} j` : `${mois} m`;
}

const VOIES_COURTES: Record<string, string> = {
  IM: "IM", INTRAMUSCULAIRE: "IM", "INTRA-MUSCULAIRE": "IM",
  SC: "SC", "SOUS-CUTANÉE": "SC", "SOUS-CUTANEE": "SC", "SOUS CUTANÉE": "SC", "SOUS CUTANEE": "SC", SOUSCUTANEE: "SC", SOUSCUTANÉE: "SC",
  IN: "IN", NASAL: "IN", NASALE: "IN", INTRANASAL: "IN", INTRANASALE: "IN", "INTRA-NASAL": "IN",
  IV: "IV", INTRAVEINEUSE: "IV", PO: "PO", ORAL: "PO", ORALE: "PO",
};

/** Code de voie court (IM / SC / IN…), ou null si la voie n'est pas renseignée. */
export function voieCourte(voie: string | null | undefined): string | null {
  const brute = voie?.trim();
  if (!brute || /^à renseigner$/i.test(brute)) return null;
  const cle = brute.toLocaleUpperCase("fr");
  return VOIES_COURTES[cle] ?? cle;
}

/** « IM · 2 ml », « IN · dose ? » ou « voie ? · 2 ml » : l'absence d'information reste visible. */
export function libelleVoieDose(voie: string | null | undefined, dose: number | null | undefined, unite: string | null | undefined): string {
  const partieDose = dose == null ? "dose ?" : `${String(dose).replace(".", ",")}${unite?.trim() ? ` ${unite.trim()}` : ""}`;
  return `${voieCourte(voie) ?? "voie ?"} · ${partieDose}`;
}

/** Tri « Avant vêlage » : les animaux sans date restent regroupés après les dates, dans les deux sens. */
export function comparerDateVelage(a: string | null | undefined, b: string | null | undefined, signe: 1 | -1 = 1): number {
  if (!a || !b) return a || b ? (a ? -1 : 1) : 0;
  return signe * (new Date(a).getTime() - new Date(b).getTime());
}
