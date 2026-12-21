// Calendrier du troupeau : construction des événements à partir des données.
// Fichier pur (sans base) : testable et partagé entre serveur et client.
//
// Convention (la même que l'agenda vaccinal, lib/vaccine-agenda.ts) :
// une tâche encore à faire dont la date est passée s'affiche AUJOURD'HUI,
// avec sa date d'origine dans le détail ; une tâche future s'affiche à sa date.

import { cleJourCalendrier, regrouperActionsAgenda, dateAffichageActionAgenda, type ActionAgenda } from "./vaccine-agenda.ts";

const JOUR_MS = 24 * 60 * 60 * 1000;

export type CategorieCalendrier = "repro" | "sante" | "veaux" | "notes";

// Teintes de la palette catégorielle validée (skill dataviz) ; toujours
// accompagnées d'un libellé (légende, liste du jour).
export const CATEGORIES_CALENDRIER: { id: CategorieCalendrier; label: string; couleur: string }[] = [
  { id: "repro", label: "Reproduction", couleur: "#ee7fac" },
  { id: "sante", label: "Santé et vaccins", couleur: "#257de0" },
  { id: "veaux", label: "Veaux", couleur: "#00b894" },
  { id: "notes", label: "Notes terrain", couleur: "#f2a600" },
];

export type TypeEvenement =
  | "VELAGE"
  | "ECHO"
  | "RETOUR_CHALEUR"
  | "BOLUS"
  | "VACCIN"
  | "FIN_ATTENTE"
  | "BOUCLAGE"
  | "SEVRAGE"
  | "NOTE";

/** Libellé court pour la grille du mois (ex. « Écho 0001 »). */
export const LIBELLE_COURT: Record<TypeEvenement, string> = {
  VELAGE: "Vêlage",
  ECHO: "Écho",
  RETOUR_CHALEUR: "Chaleur ?",
  BOLUS: "Bolus",
  VACCIN: "Vaccin",
  FIN_ATTENTE: "Fin attente",
  BOUCLAGE: "Bouclage",
  SEVRAGE: "Sevrage",
  NOTE: "Note",
};

const MOTIFS_ECHO: Record<string, string> = {
  DIAGNOSTIC_GESTATION: "Diagnostic de gestation",
  CONTROLE_SUPPLEMENTAIRE: "Contrôle supplémentaire",
};

/** Motif lisible : libellé connu, code en majuscules adouci, texte libre gardé tel quel. */
export function libelleMotifEcho(motif: string | null): string | null {
  if (!motif) return null;
  if (MOTIFS_ECHO[motif]) return MOTIFS_ECHO[motif];
  if (/^[A-Z0-9_]+$/.test(motif)) {
    const texte = motif.toLowerCase().replace(/_/g, " ");
    return texte.charAt(0).toUpperCase() + texte.slice(1);
  }
  return motif;
}

export interface EvenementCalendrier {
  id: string;
  /** Jour d'affichage, AAAA-MM-JJ. */
  jour: string;
  categorie: CategorieCalendrier;
  type: TypeEvenement;
  titre: string;
  detail?: string;
  echeance?: string;
  animal?: { nutrav: string; nom: string | null };
  numerosAnimaux?: string[];
  href: string;
  /** Vrai si la date d'origine est passée : la tâche attend toujours. */
  enAttente?: boolean;
}

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
export function formatDateCourte(date: Date): string {
  return dateCourte.format(date);
}

function jourDe(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Jour d'affichage d'une tâche : sa date si elle est à venir, sinon aujourd'hui. */
export function jourAffichage(date: Date, aujourdhui: Date): { jour: string; enAttente: boolean } {
  const enAttente = cleJourCalendrier(date) < cleJourCalendrier(aujourdhui);
  return { jour: cleJourCalendrier(enAttente ? aujourdhui : date), enAttente };
}

function plusJours(date: Date, jours: number): Date {
  return new Date(date.getTime() + jours * JOUR_MS);
}

function fiche(nutrav: string): string {
  return `/troupeau/${encodeURIComponent(nutrav)}`;
}

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

// ── Reproduction ───────────────────────────────────────────────────────────

export interface GestationEnCours {
  id: string;
  animal: { nutrav: string; nom: string | null };
  dateVelagePrevue: Date;
  capteurPose: boolean;
}

/** Vêlages prévus, et bolus / Métrabol à donner entre J-45 et J-21 (même règle que l'accueil). */
export function evenementsGestations(gestations: GestationEnCours[], aujourdhui: Date): EvenementCalendrier[] {
  const evenements: EvenementCalendrier[] = [];
  for (const gestation of gestations) {
    const terme = gestation.dateVelagePrevue;
    const { jour, enAttente } = jourAffichage(terme, aujourdhui);
    const joursAvantTerme = Math.round((jourDe(terme).getTime() - jourDe(aujourdhui).getTime()) / JOUR_MS);
    const capteur = !gestation.capteurPose && joursAvantTerme <= 23 ? "Capteur à poser" : undefined;
    evenements.push({
      id: `velage:${gestation.id}`,
      jour,
      categorie: "repro",
      type: "VELAGE",
      titre: "Vêlage prévu",
      echeance: `${enAttente ? "Terme passé le" : "Terme le"} ${formatDateCourte(terme)}`,
      detail: capteur,
      animal: gestation.animal,
      href: "/velage",
      enAttente,
    });

    const ouverture = plusJours(terme, -45);
    const fermeture = plusJours(terme, -21);
    if (cleJourCalendrier(fermeture) >= cleJourCalendrier(aujourdhui)) {
      const bolus = jourAffichage(ouverture, aujourdhui);
      evenements.push({
        id: `bolus:${gestation.id}`,
        jour: bolus.jour,
        categorie: "sante",
        type: "BOLUS",
        titre: "Bolus ou Métrabol avant vêlage",
        echeance: bolus.enAttente
          ? `À donner jusqu’au ${formatDateCourte(fermeture)}`
          : `Du ${formatDateCourte(ouverture)} au ${formatDateCourte(fermeture)}`,
        detail: "J-45 à J-21",
        animal: gestation.animal,
        href: "/sanitaire",
        enAttente: bolus.enAttente,
      });
    }
  }
  return evenements;
}

export interface EchoAFaire {
  animalId: string;
  animal: { nutrav: string; nom: string | null };
  /** Date prévue (planifiée, ou saillie + 35 jours), sinon date de la demande. */
  date: Date | null;
  motif: string | null;
}

/** Une seule écho par animal, à la date la plus proche. */
export function evenementsEchos(echos: EchoAFaire[], aujourdhui: Date): EvenementCalendrier[] {
  const parAnimal = new Map<string, EchoAFaire>();
  for (const echo of echos) {
    const actuel = parAnimal.get(echo.animalId);
    if (!actuel || (echo.date && (!actuel.date || echo.date < actuel.date))) parAnimal.set(echo.animalId, echo);
  }
  return [...parAnimal.values()].map((echo) => {
    const { jour, enAttente } = jourAffichage(echo.date ?? aujourdhui, aujourdhui);
    return {
      id: `echo:${echo.animalId}`,
      jour,
      categorie: "repro",
      type: "ECHO",
      titre: "Écho à faire",
      echeance: echo.date ? `Prévue le ${formatDateCourte(echo.date)}` : undefined,
      detail: libelleMotifEcho(echo.motif) ?? undefined,
      animal: echo.animal,
      href: "/reproduction",
      enAttente,
    };
  });
}

export interface ChaleurSurveillee {
  animalId: string;
  animal: { nutrav: string; nom: string | null };
  derniereChaleur: Date;
}

/** Fenêtre de retour en chaleur (réglage Reproduction : du jour « debut » au jour « fin » après la chaleur). */
export function evenementsRetoursChaleur(
  chaleurs: ChaleurSurveillee[],
  regle: { enabled: boolean; startDay: number; endDay: number },
  aujourdhui: Date,
): EvenementCalendrier[] {
  if (!regle.enabled) return [];
  return chaleurs.flatMap((chaleur) => {
    const debut = plusJours(chaleur.derniereChaleur, regle.startDay);
    const fin = plusJours(chaleur.derniereChaleur, regle.endDay);
    if (cleJourCalendrier(fin) < cleJourCalendrier(aujourdhui)) return [];
    const { jour, enAttente } = jourAffichage(debut, aujourdhui);
    return [{
      id: `retour:${chaleur.animalId}`,
      jour,
      categorie: "repro" as const,
      type: "RETOUR_CHALEUR" as const,
      titre: "Retour en chaleur à surveiller",
      echeance: `Du ${formatDateCourte(debut)} au ${formatDateCourte(fin)}`,
      detail: `Chaleur du ${formatDateCourte(chaleur.derniereChaleur)}`,
      animal: chaleur.animal,
      href: fiche(chaleur.animal.nutrav),
      enAttente,
    }];
  });
}

// ── Santé ──────────────────────────────────────────────────────────────────

/** Vaccins : mêmes groupes et même jour d'affichage que l'agenda du tableau vaccinal. */
export function evenementsVaccins(actions: ActionAgenda[], aujourdhui: Date): EvenementCalendrier[] {
  return regrouperActionsAgenda(actions).map((groupe) => {
    const jour = dateAffichageActionAgenda(groupe, aujourdhui);
    const numerosAnimaux = [...new Set(groupe.actions.map((action) => action.nutrav))];
    const fenetre = groupe.dateMin === groupe.dateMax
      ? `Le ${formatDateCourte(new Date(groupe.dateMin))}`
      : `Du ${formatDateCourte(new Date(groupe.dateMin))} au ${formatDateCourte(new Date(groupe.dateMax))}`;
    return {
      id: `vaccin:${groupe.cle}`,
      jour,
      categorie: "sante" as const,
      type: "VACCIN" as const,
      titre: `${groupe.medicamentNom} · ${groupe.etapeLabel}`,
      numerosAnimaux,
      echeance: fenetre,
      href: "/sanitaire/vaccins",
      enAttente: groupe.statut === "EN_RETARD" || groupe.statut === "A_FAIRE",
    };
  });
}

export interface FinAttente {
  traitementId: string;
  animal: { nutrav: string; nom: string | null };
  medicamentNom: string;
  dateFinViande: Date;
}

/** Fin du délai d'attente viande : seulement à venir (une info, pas une tâche en retard). */
export function evenementsFinsAttente(fins: FinAttente[], aujourdhui: Date): EvenementCalendrier[] {
  return fins
    .filter((fin) => cleJourCalendrier(fin.dateFinViande) >= cleJourCalendrier(aujourdhui))
    .map((fin) => ({
      id: `attente:${fin.traitementId}`,
      jour: cleJourCalendrier(fin.dateFinViande),
      categorie: "sante" as const,
      type: "FIN_ATTENTE" as const,
      titre: "Fin du délai d’attente viande",
      echeance: `Fin du délai le ${formatDateCourte(fin.dateFinViande)}`,
      detail: fin.medicamentNom,
      animal: fin.animal,
      href: fiche(fin.animal.nutrav),
    }));
}

// ── Veaux ──────────────────────────────────────────────────────────────────

export interface VeauABoucler {
  animal: { nutrav: string; nom: string | null };
  naissance: Date;
}

/** Veaux pas encore bouclés : à faire, donc affichés aujourd'hui avec leur âge. */
export function evenementsBouclages(veaux: VeauABoucler[], aujourdhui: Date): EvenementCalendrier[] {
  return veaux.map((veau) => {
    const age = Math.max(0, Math.floor((jourDe(aujourdhui).getTime() - jourDe(veau.naissance).getTime()) / JOUR_MS));
    return {
      id: `bouclage:${veau.animal.nutrav}`,
      jour: cleJourCalendrier(aujourdhui),
      categorie: "veaux" as const,
      type: "BOUCLAGE" as const,
      titre: "Bouclage à faire",
      echeance: `Né le ${formatDateCourte(veau.naissance)}`,
      detail: pluriel(age, "jour"),
      animal: veau.animal,
      href: "/troupeau/identification",
      enAttente: age > 0,
    };
  });
}

export interface SevrageAPrevoir {
  veau: { id: string; nutrav: string; nom: string | null };
  mere: { nutrav: string };
  dateSeuil: Date;
  tarirLaMere: boolean;
}

/** Sevrages (et tarissements liés) : même liste que le panneau de l'accueil. */
export function evenementsSevrages(sevrages: SevrageAPrevoir[], aujourdhui: Date): EvenementCalendrier[] {
  return sevrages.map((sevrage) => {
    const { jour, enAttente } = jourAffichage(sevrage.dateSeuil, aujourdhui);
    return {
      id: `sevrage:${sevrage.veau.id}`,
      jour,
      categorie: "veaux" as const,
      type: "SEVRAGE" as const,
      titre: sevrage.tarirLaMere ? "Sevrage et tarissement" : "Sevrage à prévoir",
      echeance: `${enAttente ? "Âge atteint" : "Âge de sevrage"} le ${formatDateCourte(sevrage.dateSeuil)}`,
      detail: `Mère ${sevrage.mere.nutrav}`,
      animal: { nutrav: sevrage.veau.nutrav, nom: sevrage.veau.nom },
      href: "/troupeau/sevrage",
      enAttente,
    };
  });
}

// ── Notes ──────────────────────────────────────────────────────────────────

export function evenementsNotes(notes: { id: string; texte: string; createdAt: Date }[]): EvenementCalendrier[] {
  return notes.map((note) => ({
    id: `note:${note.id}`,
    jour: cleJourCalendrier(note.createdAt),
    categorie: "notes" as const,
    type: "NOTE" as const,
    titre: note.texte.length > 80 ? `${note.texte.slice(0, 79)}…` : note.texte,
    detail: "Note terrain à traiter",
    href: "/",
  }));
}

// ── Mise en forme ──────────────────────────────────────────────────────────

const ORDRE_CATEGORIE: Record<CategorieCalendrier, number> = { repro: 0, sante: 1, veaux: 2, notes: 3 };

/** Événements par jour, triés : en attente d'abord, puis par catégorie et numéro d'animal. */
export function grouperParJour(evenements: EvenementCalendrier[]): Map<string, EvenementCalendrier[]> {
  const parJour = new Map<string, EvenementCalendrier[]>();
  for (const evenement of evenements) {
    const liste = parJour.get(evenement.jour) ?? [];
    liste.push(evenement);
    parJour.set(evenement.jour, liste);
  }
  for (const liste of parJour.values()) {
    liste.sort((a, b) =>
      Number(Boolean(b.enAttente)) - Number(Boolean(a.enAttente))
      || ORDRE_CATEGORIE[a.categorie] - ORDRE_CATEGORIE[b.categorie]
      || (a.animal?.nutrav ?? "").localeCompare(b.animal?.nutrav ?? "", "fr", { numeric: true }),
    );
  }
  return parJour;
}

/** Mois affiché depuis le paramètre « mois=AAAA-MM » ; mois courant sinon. */
export function moisDepuisParametre(valeur: string | undefined, aujourdhui: Date): Date {
  const match = valeur?.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const annee = Number(match[1]);
    const mois = Number(match[2]);
    if (annee >= 2000 && annee <= 2100 && mois >= 1 && mois <= 12) return new Date(annee, mois - 1, 1, 12);
  }
  return new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1, 12);
}

export function parametreMois(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
