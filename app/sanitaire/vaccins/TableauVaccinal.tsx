"use client";
import DelaiAttenteInput from "@/app/components/DelaiAttenteInput";
import MedicationWithdrawalSummary from "@/app/components/MedicationWithdrawalSummary";
import {resoudreDelaisMedicament} from "@/lib/withdrawal-prefill";
import DoseUnitSelect from "@/app/components/DoseUnitSelect";
import { normaliserUniteDose, lireDose, doseValide } from "@/lib/dose-units";
import type { PropositionDoseVaccinale } from "@/lib/vaccine-administration";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Settings } from "lucide-react";
import { useActiveExecutor } from "@/components/UserPreferencesProvider";
import ExecutantSelect, { type Intervenant } from "@/app/sanitaire/nouvel-evenement/ExecutantSelect";
import { formatAgeTerrain } from "@/lib/animal-age";
import { regrouperActesVaccinaux } from "@/lib/vaccination-session";
import MedicamentPicker, { type MedicamentOption } from "@/app/sanitaire/nouvel-evenement/MedicamentPicker";
import { medicamentCompatibleAvecEtape } from "@/lib/vaccine-attachment";
import { actionsSelectionAnimaux, basculerSelectionVisibles, celluleVaccinaleSelectionnable, etatSelectionMaitre, libelleAnimauxSelectionnes } from "@/lib/vaccine-selection";
import { construireChargeSoin } from "@/lib/vaccine-soin-seance";
import { pendingIndexes, markCompleted, hasUncertainWrite } from "@/lib/vaccine-session-retry";
import { actesDuVaccin, actesVaccinauxNonClasses, anneesDisponibles, datesCompactes, memeActeVaccinal, type ActeHistorique } from "@/lib/vaccine-history-view";
import { alerteDejaPresentee, finFenetreProche, classeStatutVaccinal, comparerDateVelage, comparerUrgenceVaccinaleLigne, prioriteVaccinaleLigne, resumerPrioritesVaccinales, nomControleVaccinal, nomsControleBlocVaccinal, formatTempsAvantVelage, libelleVoieDose, voieCourte } from "@/lib/vaccine-table-presentation";
import { libelleFenetreVaccinale, selectionDepuisGroupeAgenda, type ActionAgenda, type GroupeAgenda } from "@/lib/vaccine-agenda";
import { useVaccinWorkspace, type VaccinMode } from "./useVaccinWorkspace";
import { compterVaccinationsVisibles } from "@/lib/vaccine-header-counts";
import { cleAnnulation, DISMISSAL_KEY, filtrerEcheances, lireAnnulations } from "@/lib/vaccine-dismissal";
import CalendrierVaccinal from "./CalendrierVaccinal";
import { correspondRechercheAnimal } from "@/lib/vaccine-animal-search.mjs";

import type { AlerteVaccinale } from "@/lib/vaccine-safety";

interface CelluleGrille {
  sansDateLimite?: boolean;
  statut: "FAIT" | "BIENTOT" | "A_FAIRE" | "EN_RETARD" | "PREVU" | "VIDE";
  date: string | null;
  horsProgramme?: boolean;
  motifSansEcheance?: "HORS_CIBLE" | "ACQUIS_SANS_PREUVE" | "CALCUL_A_CONFIRMER";
  raisonsHorsCible?: { critere: "CATEGORIE" | "SEXE" | "GESTATION" | "RANG_VELAGE" | "LOT"; detail: string }[];
  aValider: boolean;
  rattachementProtocoleAutorise: boolean;
  historiquesAValider: HistoriqueAValider[];
  actes: ActeHistorique[];
  prochaine: { statut: "BIENTOT" | "A_FAIRE" | "EN_RETARD" | "PREVU"; date: string; fenetre: { debut: string; fin: string } } | null;
  fenetre: { debut: string; fin: string } | null;
  administrationSpecifique?: boolean;
  voie?: string | null;
  dose?: number | null;
  uniteDosage?: string | null;
}

interface HistoriqueAValider {
  sourceType: "VACCINATION" | "TRAITEMENT";
  sourceId: string | null;
  date: string;
  vaccin: string;
  medicamentId: string | null;
  protocoleId: string;
  protocoleNom: string;
  gestationId: string | null;
  raison: string;
  protocoleLieAuVelage: boolean;
  etapesCompatibles: { id: string; label: string }[];
}

interface Ligne {
  animalId: string;
  nutrav: string;
  nom: string | null;
  mereNutrav: string | null;
  mereNom: string | null;
  mereLiee: boolean;
  sexe: string;
  categorie: string;
  danaisIso: string;
  gestationId: string | null;
  dateVelagePrevueIso: string | null;
  cellules: Record<string, CelluleGrille>;
  actes: ActeHistorique[];
}

interface SousColonne {
  id: string;
  label: string;
  cycle: string | null;
  protocoleId: string | null;
  medicamentId: string | null;
  medicamentNom: string | null;
  voie: string | null;
  dose: number | null;
  uniteDosage: string | null;
  propositionDose?: PropositionDoseVaccinale | null;
}

interface Bloc {
  cle: string;
  nom: string;
  voie: string | null;
  sousColonnes: SousColonne[];
  protocoleId: string | null;
  medicamentId: string | null;
  protocoleNom: string | null;
  protocoleLieAuVelage: boolean;
  medicamentIds: string[];
  etapes: { id: string; reference: string; medicamentIds: string[] }[];
}

type Statut = "aFaire" | "enRetard" | "faits";
type Tri = "numero" | "age" | "sexe" | "velage" | `vaccin:${string}`;
type DirectionTri = "asc" | "desc";
type ColonneAnimal = "numero" | "nom" | "mere" | "age" | "sexe" | "velage";
type ColonneMasquable = Exclude<ColonneAnimal, "numero">;

interface ActeSelectionne {
  cle: string;
  ligne: Ligne;
  bloc: Bloc;
  etape: SousColonne;
}

interface GroupeSession {
  cle: string;
  bloc: Bloc;
  etape: SousColonne;
  actes: ActeSelectionne[];
}

interface AjustementGroupe {
  voie: string;
  dose: string;
  uniteDosage: string;
}

function administrationDefaut(cellule: CelluleGrille | undefined, etape: SousColonne): AjustementGroupe {
  const source = cellule?.administrationSpecifique ? cellule : etape;
  const voie = source.voie?.trim() ?? "";
  const uniteDosage = normaliserUniteDose(source.uniteDosage);
  return {
    voie: /^à renseigner$/i.test(voie) ? "" : voie,
    dose: uniteDosage && typeof source.dose === "number" && Number.isFinite(source.dose) && source.dose > 0 ? String(source.dose) : "",
    uniteDosage,
  };
}

// Une proposition contextuelle de la Pharmacie préremplit seulement l'écran de
// confirmation. Ne jamais remplacer une posologie spécifique du questionnaire.
function administrationAConfirmer(cellule: CelluleGrille | undefined, etape: SousColonne, ancien?: AjustementGroupe): AjustementGroupe {
  const defaut = administrationDefaut(cellule, etape);
  const p = cellule?.administrationSpecifique ? null : etape.propositionDose;
  // Un ancien brouillon vide ne doit pas masquer la nouvelle proposition ; en
  // revanche ne jamais écraser une dose, une unité ou une voie saisie manuellement.
  if (ancien && (ancien.dose.trim() || ancien.uniteDosage.trim() || (ancien.voie.trim() && voieCourte(ancien.voie) !== voieCourte(p?.voie ?? defaut.voie)))) return ancien;
  return p && !defaut.dose ? { voie: p.voie, dose: String(p.dose), uniteDosage: p.uniteDosage } : ancien ?? defaut;
}

function administrationComplete(a: AjustementGroupe | undefined): boolean {
  return Boolean(a?.voie.trim() && !/^à renseigner$/i.test(a.voie.trim()) && lireDose(a.dose) !== null && normaliserUniteDose(a.uniteDosage));
}

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });
const afficherDate = (date: string) => dateCourte.format(new Date(date));
const ageJours = (danaisIso: string) => Math.floor((Date.now() - new Date(danaisIso).getTime()) / 86_400_000);
const colonnesAnimal: { id: ColonneAnimal; label: string }[] = [
  { id: "numero", label: "N°" },
  { id: "nom", label: "Nom" },
  { id: "mere", label: "Mère" },
  { id: "age", label: "Âge" },
  { id: "sexe", label: "Sexe" },
  { id: "velage", label: "Avant vêlage" },
];
const colonnesMasquables = colonnesAnimal.filter((colonne): colonne is { id: ColonneMasquable; label: string } => colonne.id !== "numero");
const largeurColonne: Record<ColonneAnimal, number> = { numero: 64, nom: 92, mere: 72, age: 66, sexe: 42, velage: 76 };
const repereGenisse: Record<string, { titre: string; couleur: string }> = {
  PETITE_GENISSE: { titre: "Petite génisse", couleur: "bg-lime-500" },
  MOYENNE_GENISSE: { titre: "Moyenne génisse", couleur: "bg-emerald-600" },
  GRANDE_GENISSE: { titre: "Grande génisse", couleur: "bg-teal-600" },
};
const largeurSelection = 38;
const dateLocaleIso = () => {
  const date = new Date();
  const decalage = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - decalage).toISOString().slice(0, 10);
};
const cleActe = (animalId: string, etapeId: string) => `${animalId}|${etapeId}`;
const estAFaire = (statut: CelluleGrille["statut"]) => statut === "A_FAIRE" || statut === "BIENTOT" || statut === "PREVU";
// Une case FAIT n'est jamais verrouillée : une nouvelle administration reste possible (via l'historique).
const statutEffectif = (cellule: CelluleGrille): CelluleGrille["statut"] => cellule.statut === "FAIT" && cellule.prochaine ? cellule.prochaine.statut : cellule.statut;

function correspondStatut(cellule: CelluleGrille, filtres: ReadonlySet<Statut>): boolean {
  if (filtres.size === 0) return true;
  // Une situation à vérifier ne doit jamais être invisible avec le filtre Retards.
  if (filtres.has("enRetard") && (cellule.aValider || cellule.motifSansEcheance === "CALCUL_A_CONFIRMER" || cellule.motifSansEcheance === "ACQUIS_SANS_PREUVE" || cellule.horsProgramme)) return true;
  const statut = statutEffectif(cellule);
  return (filtres.has("faits") && cellule.statut === "FAIT")
    || (filtres.has("aFaire") && estAFaire(statut))
    || (filtres.has("enRetard") && statut === "EN_RETARD");
}

const emptyDismissals = () => null;
const dismissalEvent = "cesam:vaccins:annulations-change";
function subscribeDismissals(notify: () => void) {
  function fromOtherTab(e: StorageEvent) { if (e.key === DISMISSAL_KEY || e.key === null) notify(); }
  window.addEventListener("storage", fromOtherTab);
  window.addEventListener(dismissalEvent, notify);
  return () => {
    window.removeEventListener("storage", fromOtherTab);
    window.removeEventListener(dismissalEvent, notify);
  };
}
function readDismissals() {
  try { return window.localStorage.getItem(DISMISSAL_KEY); } catch { return null; }
}


export default function TableauVaccinal({ blocs, lignes: lignesSource, actionsPrevues, alertesVaccinales = [], focusAccueil=null }: { alertesVaccinales?: AlerteVaccinale[]; blocs: Bloc[]; lignes: Ligne[]; actionsPrevues: ActionAgenda[]; focusAccueil?:{historique?:boolean;vaccin?:string;titre:string;detail:string;actions:{animalId:string;etapeId:string;dateMin:string;dateMax:string;cle:string}[]}|null }) {
  const router = useRouter();
  const [vue, setVue] = useState<"TABLEAU" | "AGENDA">("TABLEAU");
  function filtresAccueil() {
    // Depuis l'accueil, seule la colonne de vaccin est préfiltrée. Jamais de liste fermée
    // de numéros : les retards, les fenêtres ouvertes et les prochaines restent ensemble.
    if (!focusAccueil?.vaccin) return {recherche:"",modes:{} as Record<string,VaccinMode>,vide:false};
    const vacc = focusAccueil.vaccin.toLocaleUpperCase('fr');
    const etapes = new Set(focusAccueil.actions.map(a=>a.etapeId));
    const cibles = blocs.filter(b=>nomsControleBlocVaccinal(b).some(nom=>nom.toLocaleUpperCase("fr")===nomControleVaccinal(vacc).toLocaleUpperCase("fr")) || b.nom.toLocaleUpperCase("fr")===vacc || b.sousColonnes.some(e=>etapes.has(e.id)));
    return {recherche:"",modes:cibles.length?Object.fromEntries(blocs.map(b=>[b.cle,cibles.includes(b)?"OUVERT":"MASQUE"])) as Record<string,VaccinMode>:{},vide:false};
  }
  const [initialAccueil] = useState(()=>filtresAccueil());
  const [recherche, setRecherche] = useState(initialAccueil.recherche);
  const [vaccinModes, setVaccinModes] = useState<Record<string, VaccinMode>>(initialAccueil.modes);
  const [cibleVide,setCibleVide] = useState(initialAccueil.vide);
  const initialisationAccueil = useRef(false);
  useEffect(()=>{if(!focusAccueil||initialisationAccueil.current)return;initialisationAccueil.current=true;const filtres=filtresAccueil();setRecherche(filtres.recherche);setVaccinModes(filtres.modes);setCibleVide(filtres.vide);setStatuts(new Set());setTri(null);setDirectionTri(null)},[focusAccueil]);
  const [statuts, setStatuts] = useState<Set<Statut>>(new Set());
  const [tri, setTri] = useState<Tri | null>(null);
  const [directionTri, setDirectionTri] = useState<DirectionTri | null>(null);
  const [colonnesMasquees, setColonnesMasquees] = useState<Set<ColonneMasquable>>(new Set());
  const [menuColonne, setMenuColonne] = useState<{ colonne: ColonneMasquable; x: number; y: number } | null>(null);
  const menuColonneRef = useRef<HTMLDivElement>(null);
  const [colonnesMenuOuvert, setColonnesMenuOuvert] = useState(false);
  const [dateSession, setDateSession] = useState(dateLocaleIso);
  const [executantChoisi, setExecutant] = useState("");
  const profilExecutant = useActiveExecutor();
  const executant = executantChoisi || profilExecutant;
  const [ordonnanceNumeroSession, setOrdonnanceNumeroSession] = useState("");
  const [ordonnanceIdSession, setOrdonnanceIdSession] = useState("");
  const [ordonnanceEnAttente, setOrdonnanceEnAttente] = useState(false);
  const [ordonnancesDisponibles, setOrdonnancesDisponibles] = useState<Array<{ id: string; numero: string | null; date: string; veterinaireNom: string | null }>>([]);
  const [ordonnancesSelectionnees, setOrdonnancesSelectionnees] = useState<string[]>([]);
  const [ajoutOrdonnanceOuvert, setAjoutOrdonnanceOuvert] = useState(false);
  const [nouvelleOrdo, setNouvelleOrdo] = useState({ numero: "", date: dateLocaleIso(), veterinaireNom: "", medicamentNom: "HEPIZOVAC" });
  const [ajoutOrdoEnCours, setAjoutOrdoEnCours] = useState(false);
  const [intervenants, setIntervenants] = useState<Intervenant[]>([]);
  const [animauxSelectionnes, setAnimauxSelectionnes] = useState<Set<string>>(new Set());
  const [uniquementSelection, setUniquementSelection] = useState(false);
  const [actesSelectionnes, setActesSelectionnes] = useState<Set<string>>(new Set());
  const [donneesManquantes, setDonneesManquantes] = useState(false);
  const [ajustements, setAjustements] = useState<Record<string, AjustementGroupe>>({});
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [rattachementEnCours, setRattachementEnCours] = useState(false);
  const [lotCorrectionOuvert, setLotCorrectionOuvert] = useState(false);
  const [lotVaccinId, setLotVaccinId] = useState("");
  const [lotEtapeId, setLotEtapeId] = useState("");
  const [lotSelection, setLotSelection] = useState<Set<string>>(new Set());
  const [lotEnCours, setLotEnCours] = useState(false);
  const [lotErreur, setLotErreur] = useState("");
  const [lotRapport, setLotRapport] = useState("");

  const [etapeChoisie, setEtapeChoisie] = useState("");
  const [anneesAffichees, setAnneesAffichees] = useState<Set<number>>(() => new Set([new Date().getFullYear()]));
  const [toutHistorique, setToutHistorique] = useState(false);
  const [panneauHistorique, setPanneauHistorique] = useState<{ animalId: string; blocCle: string; etapeId: string } | null>(null);
  const [historiqueNonClasseAnimalId, setHistoriqueNonClasseAnimalId] = useState<string | null>(null);
  const [acteEnEdition, setActeEnEdition] = useState<string | null>(null);
  const [acteOrdonnanceEnEdition, setActeOrdonnanceEnEdition] = useState<string | null>(null);
  const [ordonnanceHistoriqueId, setOrdonnanceHistoriqueId] = useState("");
  const [ordonnancesHistorique, setOrdonnancesHistorique] = useState<Array<{ id: string; numero: string | null; date: string; veterinaireNom: string | null }>>([]);
  const [chargementOrdonnancesHistorique, setChargementOrdonnancesHistorique] = useState(false);
  const [soinOuvert, setSoinOuvert] = useState(false);
  const [medicamentsSoins, setMedicamentsSoins] = useState<MedicamentOption[]>([]);
  const [soinMedicament, setSoinMedicament] = useState<MedicamentOption | null>(null);
  const [soinVoie, setSoinVoie] = useState("");
  const [soinDose, setSoinDose] = useState("");
  const [soinUnite, setSoinUnite] = useState("");
  const [soinViande,setSoinViande]=useState("");
  const [soinLait,setSoinLait]=useState("");
  const [soinAnimaux, setSoinAnimaux] = useState<Set<string>>(new Set());
  const [soinModifierAnimaux, setSoinModifierAnimaux] = useState(false);
  const [soinEnCours, setSoinEnCours] = useState(false);
  const [soinMessage, setSoinMessage] = useState("");
  const [soinsEnAttente, setSoinsEnAttente] = useState<ReturnType<typeof construireChargeSoin>[]>([]);
  const [soinsEnregistres, setSoinsEnregistres] = useState<Set<number>>(new Set());
  const enregistrementVerrou = useRef(false);
  const vaccinationsTerminees = useRef(new Set<string>());
  const soinsTermines = useRef(new Set<number>());
  const [repriseBloquee, setRepriseBloquee] = useState(false);
  const [vaccinsMenuOuvert, setVaccinsMenuOuvert] = useState(false);
  const [saisieOuverte, setSaisieOuverte] = useState(false);
  const [ordonnancePanneauOuvert, setOrdonnancePanneauOuvert] = useState(false);

  const rawAnnulations = useSyncExternalStore(subscribeDismissals, readDismissals, emptyDismissals);
  const annulations = useMemo(() => lireAnnulations(rawAnnulations), [rawAnnulations]);
  const actionsVisibles = useMemo(() => filtrerEcheances(actionsPrevues, annulations), [actionsPrevues, annulations]);
  const echeancesParCase = useMemo(() => new Map(actionsPrevues.map((a) => [cleActe(a.animalId, a.etapeId), a])), [actionsPrevues]);
  const [actionGestion, setActionGestion] = useState<ActionAgenda | null>(null);
  const [messageGestion, setMessageGestion] = useState("");
  const dialogueGestion = useRef<HTMLDialogElement>(null);
  const dialogueLot = useRef<HTMLDialogElement>(null);
  const [modeAnnulation, setModeAnnulation] = useState(false);
  const [echeancesChoisies, setEcheancesChoisies] = useState<Set<string>>(new Set());
  const echeancesLot = actionsVisibles.filter((a) => echeancesChoisies.has(cleAnnulation(a)));

  function quitterAnnulation() {
    setModeAnnulation(false);
    setEcheancesChoisies(new Set());
  }
  const lignes = useMemo(() => {
    if (!annulations.size) return lignesSource;
    return lignesSource.map((ligne) => {
      const cellules = { ...ligne.cellules };
      let modifiee = false;
      for (const [etapeId, cellule] of Object.entries(ligne.cellules)) {
        const action = echeancesParCase.get(cleActe(ligne.animalId, etapeId));
        if (!action || cellule.aValider || !annulations.has(cleAnnulation(action))) continue;
        cellules[etapeId] = cellule.statut === "FAIT"
          ? { ...cellule, prochaine: null }
          : { ...cellule, statut: "VIDE", fenetre: null };
        modifiee = true;
      }
      return modifiee ? { ...ligne, cellules } : ligne;
    });
  }, [lignesSource, echeancesParCase, annulations]);

  useEffect(() => {
    if (actionGestion && !dialogueGestion.current?.open) dialogueGestion.current?.showModal();
  }, [actionGestion]);

  function enregistrerAnnulation(actions: ActionAgenda[], annuler: boolean) {
    try {
      const prochaines = lireAnnulations(window.localStorage.getItem(DISMISSAL_KEY));
      for (const action of actions) {
        if (annuler) prochaines.add(cleAnnulation(action));
        else prochaines.delete(cleAnnulation(action));
      }
      window.localStorage.setItem(DISMISSAL_KEY, JSON.stringify([...prochaines]));
      if (annuler) setActesSelectionnes((actuels) => {
        const suivantes = new Set(actuels);
        for (const action of actions) suivantes.delete(cleActe(action.animalId, action.etapeId));
        return suivantes;
      });
      window.dispatchEvent(new Event(dismissalEvent));
      setMessageGestion(annuler
        ? `${actions.length === 1 ? "Échéance annulée" : `${actions.length} échéances annulées`} sur cet appareil. Aucun vaccin enregistré.`
        : "Échéance réactivée.");
      dialogueGestion.current?.close();
    } catch {
      setMessageGestion("Impossible d’enregistrer le choix sur cet appareil.");
      dialogueGestion.current?.close();
    }
  }

  const { message: messageBrouillon, vider: viderBrouillon, ready:brouillonCharge } = useVaccinWorkspace({
    vue, recherche, vaccinModes, statuts, tri, directionTri, colonnesMasquees, anneesAffichees, toutHistorique, uniquementSelection,
    animauxSelectionnes, actesSelectionnes, dateSession, executant: executantChoisi, ajustements,
  }, { setVue, setRecherche, setVaccinModes, setStatuts, setTri, setDirectionTri, setColonnesMasquees, setAnneesAffichees, setToutHistorique, setUniquementSelection, setAnimauxSelectionnes, setActesSelectionnes, setDateSession, setExecutant, setAjustements }, lignesSource, blocs, !!focusAccueil);

  useEffect(() => {
    fetch("/api/intervenants").then((reponse) => reponse.json()).then(setIntervenants).catch(() => {});
  }, []);

  useEffect(() => {
    function fermerMenu(event: PointerEvent) {
      if (!menuColonneRef.current?.contains(event.target as Node)) setMenuColonne(null);
    }
    function fermerSurEchap(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuColonne(null);
        setVaccinsMenuOuvert(false);
        setColonnesMenuOuvert(false);
      }
    }
    document.addEventListener("pointerdown", fermerMenu);
    window.addEventListener("keydown", fermerSurEchap);
    return () => {
      document.removeEventListener("pointerdown", fermerMenu);
      window.removeEventListener("keydown", fermerSurEchap);
    };
  }, []);

  const modeVaccin = (cle: string): VaccinMode => vaccinModes[cle] ?? "OUVERT";
  const changerModeVaccin = (cle: string, mode: VaccinMode) => {
    setVaccinModes((actuels) => ({ ...actuels, [cle]: mode }));
    if (mode === "MASQUE" && tri?.startsWith("vaccin:") && blocs.some(b => b.cle === cle && b.sousColonnes.some(e => tri === `vaccin:${e.id}`))) {
      setTri(null); setDirectionTri(null);
    }
  };
  const blocsDisponibles = blocs;
  const blocsAffiches=useMemo(()=>blocsDisponibles.filter(b=>vaccinModes[b.cle]!=="MASQUE"),[blocsDisponibles,vaccinModes]);
  const vaccinsMasques=blocsDisponibles.length-blocsAffiches.length;


  const alertesParAnimal = useMemo(()=>{
    const m=new Map<string,AlerteVaccinale[]>();
    for(const a of alertesVaccinales) if(focusAccueil?.historique ? !!a.velage : !a.velage) m.set(a.animalId,[...(m.get(a.animalId)??[]),a]);
    return m;
  },[alertesVaccinales,focusAccueil?.historique]);
  const alertesBloc = (ligne:Ligne,bloc:Bloc) => (alertesParAnimal.get(ligne.animalId)??[]).filter(a=>nomsControleBlocVaccinal(bloc).includes(a.vaccin));
  const resultat = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");
    const filtres = lignes.filter((ligne) => {
      if(cibleVide)return false;
      if(!correspondRechercheAnimal(ligne,terme))return false;
      if(focusAccueil?.historique && !terme && !(alertesParAnimal.get(ligne.animalId)??[]).some(a=>blocsAffiches.some(b=>nomsControleBlocVaccinal(b).includes(a.vaccin)))) return false;
      // Sur un vaccin ciblé, masquer uniquement les lignes entièrement non concernées.
      // Une recherche explicite, un acte, une échéance, une anomalie ou une sélection les rend visibles.
      if (!terme && blocsAffiches.length === 1 && blocsAffiches[0].protocoleId && !animauxSelectionnes.has(ligne.animalId)) {
        const bloc = blocsAffiches[0];
        if(bloc.protocoleLieAuVelage && !ligne.gestationId && !focusAccueil?.historique) return false;
        const noms = nomsControleBlocVaccinal(bloc);
        const concerne = (alertesParAnimal.get(ligne.animalId)??[]).some(a=>noms.includes(a.vaccin)) || bloc.sousColonnes.some(e=>{
          const c=ligne.cellules[e.id];return !!c && (c.statut!=="VIDE" || c.aValider || c.horsProgramme || c.historiquesAValider.length>0 || (!!c.motifSansEcheance && c.motifSansEcheance!=="HORS_CIBLE"));
        });
        if (!concerne) return false;
      }
      if (statuts.size === 0) return true;
      if (statuts.has("aFaire") && (alertesParAnimal.get(ligne.animalId)??[]).some(a=>(a.motif==="A_PREVOIR"||a.motif==="TRACE_MANQUANTE")&&blocsAffiches.some(b=>nomsControleBlocVaccinal(b).includes(a.vaccin)))) return true;
      if (statuts.has("enRetard") && (alertesParAnimal.get(ligne.animalId)??[]).some(a=>a.motif!=="TRACE_MANQUANTE" && a.motif!=="A_PREVOIR" && blocsAffiches.some(b=>nomsControleBlocVaccinal(b).includes(a.vaccin)))) return true;
      return blocsAffiches.some((bloc) => bloc.sousColonnes.some((etape) => {
        const cellule = ligne.cellules[etape.id];
        return cellule && correspondStatut(cellule, statuts);
      }));
    });
    const lignesFiltrees = uniquementSelection ? filtres.filter((ligne) => animauxSelectionnes.has(ligne.animalId)) : filtres;
    const parNumero = (a: Ligne, b: Ligne) => a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true });
    if (!tri || !directionTri || tri.startsWith("vaccin:")) {
      const etapeId = tri?.startsWith("vaccin:") ? tri.slice("vaccin:".length) : null;
      const blocSelectionne = etapeId ? blocsAffiches.find(bloc => bloc.sousColonnes.some(etape => etape.id === etapeId)) : undefined;
      // Par défaut, l'animal le plus urgent sur les vaccins visibles vient en premier.
      // Un clic sur une étape cible cette étape et les alertes indépendantes de son vaccin,
      // même lorsque la case est vide. La priorité sanitaire ne s'inverse jamais.
      const blocsTri = blocSelectionne ? [blocSelectionne] : blocsAffiches;
      const etapesTri = blocSelectionne && etapeId ? [etapeId] : blocsTri.flatMap(bloc => bloc.sousColonnes.map(etape => etape.id));
      const nomsTri = new Set(blocsTri.flatMap(nomsControleBlocVaccinal));
      const reference = dateLocaleIso();
      const priorites = new Map(lignesFiltrees.map(ligne => [ligne.animalId, prioriteVaccinaleLigne(
        etapesTri.map(id => ligne.cellules[id]),
        (alertesParAnimal.get(ligne.animalId) ?? []).filter(alerte => nomsTri.has(alerte.vaccin)),
        reference,
      )]));
      return [...lignesFiltrees].sort((a, b) => comparerUrgenceVaccinaleLigne(priorites.get(a.animalId)!, priorites.get(b.animalId)!) || parNumero(a, b));
    }
    const signe = directionTri === "desc" ? -1 : 1;
    return [...lignesFiltrees].sort((a, b) => {
      if (tri === "age") return signe * (ageJours(a.danaisIso) - ageJours(b.danaisIso));
      if (tri === "sexe") return signe * a.sexe.localeCompare(b.sexe) || a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true });
      if (tri === "velage") {
        return comparerDateVelage(a.dateVelagePrevueIso, b.dateVelagePrevueIso, signe) || a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true });
      }
      return signe * a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true });
    });
  }, [animauxSelectionnes, blocsAffiches, directionTri, cibleVide, lignes, recherche, statuts, tri, uniquementSelection, alertesParAnimal, focusAccueil?.historique]);
  const selectionHorsFocus=!!focusAccueil&&vue==="TABLEAU"&&(()=>{const ids=new Set(resultat.map(l=>l.animalId));const etapes=new Set(blocsAffiches.flatMap(b=>b.sousColonnes.map(e=>e.id)));return [...animauxSelectionnes].some(id=>!ids.has(id))||[...actesSelectionnes].some(cle=>{const [id,etape]=cle.split("|");return !ids.has(id)||!etapes.has(etape);});})();
  const nonClassesParAnimal = useMemo(() => new Map(lignes.map((ligne) => [
    ligne.animalId, actesVaccinauxNonClasses(ligne.actes, ligne.cellules),
  ])), [lignes]);

  // Le même jeu de lignes filtrées que celui réellement affiché : aucun nouveau calcul sanitaire.
  const compteursVaccin = useMemo(() => compterVaccinationsVisibles(resultat, blocsAffiches), [resultat, blocsAffiches]);
  const resumeVaccinFiltre = useMemo(() => {
    if (blocsAffiches.length !== 1) return null;
    const bloc = blocsAffiches[0];
    const noms = new Set(nomsControleBlocVaccinal(bloc));
    const reference = dateLocaleIso();
    const priorites = resultat.map(ligne => prioriteVaccinaleLigne(
      bloc.sousColonnes.map(etape => ligne.cellules[etape.id]),
      (alertesParAnimal.get(ligne.animalId) ?? []).filter(alerte => noms.has(alerte.vaccin)),
      reference,
    ));
    return { nom: bloc.nom, ...resumerPrioritesVaccinales(priorites,reference) };
  }, [resultat, blocsAffiches, alertesParAnimal]);
  const prochainsVaccin = (bloc:Bloc) => resultat.filter(l=>bloc.sousColonnes.some(e=>l.cellules[e.id] && statutEffectif(l.cellules[e.id])==="BIENTOT") || alertesBloc(l,bloc).some(a=>a.motif==="A_PREVOIR"&&a.debut&&Date.parse(a.debut)-Date.parse(dateLocaleIso())<=7*86400000)).length;

  const anneeCourante = new Date().getFullYear();
  const anneesListe = useMemo(() => anneesDisponibles(lignes.flatMap((ligne) => ligne.actes.map((acte) => acte.date)), anneeCourante), [anneeCourante, lignes]);
  // Filtre d'affichage uniquement : la grille (planner) est toujours calculée sur tout l'historique.
  const anneesFiltre = toutHistorique ? null : anneesAffichees;
  const etatMaitre = etatSelectionMaitre(resultat.map((ligne) => ligne.animalId), animauxSelectionnes);

  const actes = useMemo(() => {
    const index = new Map<string, ActeSelectionne>();
    for (const ligne of lignes) {
      for (const bloc of blocs) {
        for (const etape of bloc.sousColonnes) {
          const cle = cleActe(ligne.animalId, etape.id);
          const echeance = echeancesParCase.get(cle);
          if (actesSelectionnes.has(cle) && !(echeance && annulations.has(cleAnnulation(echeance)))) index.set(cle, { cle, ligne, bloc, etape });
        }
      }
    }
    return [...index.values()];
  }, [actesSelectionnes, annulations, blocs, echeancesParCase, lignes]);

  const groupesSession = useMemo(() => {
    return regrouperActesVaccinaux(
      actes,
      (acte) => acte.etape.medicamentId,
      (acte) => {
        const cellule = acte.ligne.cellules[acte.etape.id];
        const administration = administrationDefaut(cellule, acte.etape);
        return JSON.stringify([acte.etape.id, !!cellule?.rattachementProtocoleAutorise, administration]);
      },
    )
      .map(({ cle, actes: actesGroupe }): GroupeSession => ({
        cle,
        bloc: actesGroupe[0].bloc,
        etape: actesGroupe[0].etape,
        actes: actesGroupe,
      }));
  }, [actes]);

  const nombreAnimaux = new Set(actes.map((acte) => acte.ligne.animalId)).size;

  function basculerTri(valeur: Tri) {
    if (valeur.startsWith("vaccin:")) {
      const dejaSelectionne = tri === valeur;
      setTri(dejaSelectionne ? null : valeur);
      setDirectionTri(dejaSelectionne ? null : "asc");
      return;
    }
    if (tri !== valeur || !directionTri) {
      setTri(valeur);
      setDirectionTri("asc");
      return;
    }
    if (directionTri === "asc") {
      setDirectionTri("desc");
      return;
    }
    setTri(null);
    setDirectionTri(null);
  }

  function indicateurTri(valeur: Tri) {
    if (tri !== valeur) return null;
    return <span aria-hidden="true" className="ml-1 text-[10px] text-gray-500">{valeur.startsWith("vaccin:") || directionTri === "asc" ? "↑" : "↓"}</span>;
  }

  function ouvrirMenuColonne(event: React.MouseEvent, colonne: ColonneMasquable) {
    event.preventDefault();
    setMenuColonne({
      colonne,
      x: Math.min(event.clientX, window.innerWidth - 240),
      y: Math.min(event.clientY, window.innerHeight - 220),
    });
  }

  function masquerColonne(colonne: ColonneMasquable) {
    setColonnesMasquees((actuelles) => new Set(actuelles).add(colonne));
    if (tri === colonne) {
      setTri(null);
      setDirectionTri(null);
    }
    setMenuColonne(null);
  }

  function reafficherColonne(colonne: ColonneMasquable) {
    setColonnesMasquees((actuelles) => {
      const suivantes = new Set(actuelles);
      suivantes.delete(colonne);
      return suivantes;
    });
    setMenuColonne(null);
  }

  function enteteTriable(label: string, valeur: Tri, colonne: ColonneAnimal, classe: string) {
    if (colonne !== "numero" && colonnesMasquees.has(colonne)) return null;
    return <th rowSpan={2} scope="col" onContextMenu={colonne === "numero" ? undefined : (event) => ouvrirMenuColonne(event, colonne)} className={`animal-fixed animal-fixed-${colonne} ${classe}`} style={{ left: decalageColonne(colonne), width: largeurColonne[colonne], minWidth: largeurColonne[colonne] }}><button type="button" onClick={() => basculerTri(valeur)} className="w-full py-0.5 text-left font-bold" aria-label={`Trier par ${label}`}>{label}{indicateurTri(valeur)}</button></th>;
  }

  function decalageColonne(colonne: ColonneAnimal) {
    let decalage = largeurSelection;
    for (const candidate of colonnesAnimal) {
      if (candidate.id === colonne) break;
      if (candidate.id === "numero" || !colonnesMasquees.has(candidate.id)) decalage += largeurColonne[candidate.id];
    }
    return decalage;
  }

  function basculerDansSet<T>(setter: React.Dispatch<React.SetStateAction<Set<T>>>, valeur: T) {
    setter((actuels) => {
      const suivants = new Set(actuels);
      if (suivants.has(valeur)) suivants.delete(valeur); else suivants.add(valeur);
      return suivants;
    });
  }

  function basculerActe(ligne: Ligne, etape: SousColonne) {
    const cellule = ligne.cellules[etape.id];
    if (!celluleVaccinaleSelectionnable(cellule, etape.medicamentId)) return;
    basculerDansSet(setActesSelectionnes, cleActe(ligne.animalId, etape.id));
  }

  function basculerAnimauxVisibles() {
    setAnimauxSelectionnes((actuels) => basculerSelectionVisibles(resultat.map((ligne) => ligne.animalId), actuels));
  }

  function administrationsParDefaut() {
    return Object.fromEntries(groupesSession.map((g) => [g.cle, administrationDefaut(g.actes[0].ligne.cellules[g.etape.id], g.etape)]));
  }

  const ordonnancesSessionEligibles = ordonnancesDisponibles.filter((ordonnance) => ordonnance.date.slice(0, 10) <= dateSession);
  const ordonnanceSessionDateValide = !ordonnanceIdSession || ordonnancesSessionEligibles.some((ordonnance) => ordonnance.id === ordonnanceIdSession);
  const medicamentsSession = [...new Set(groupesSession.map((groupe) => groupe.etape.medicamentNom || groupe.bloc.nom).filter(Boolean))];
  useEffect(() => {
    if (medicamentsSession.length !== 1) { setOrdonnancesDisponibles([]); setOrdonnancesSelectionnees([]); return; }
    let actif = true;
    fetch("/api/ordonnances/for-medicament?nom=" + encodeURIComponent(medicamentsSession[0]) + "&date=" + encodeURIComponent(dateSession))
      .then((reponse) => reponse.json())
      .then((donnees) => { if (actif) setOrdonnancesDisponibles(Array.isArray(donnees) ? donnees.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) : []); })
      .catch(() => { if (actif) setOrdonnancesDisponibles([]); });
    return () => { actif = false; };
  }, [medicamentsSession.join("|"), dateSession]);

  async function ajouterOrdonnanceSession() {
    if (nouvelleOrdo.date > dateSession) { setErreur("Une ordonnance postérieure à la séance ne peut pas être associée."); return; }
    if (!nouvelleOrdo.numero.trim() || !nouvelleOrdo.date || !nouvelleOrdo.medicamentNom.trim()) { setErreur("Numéro, date et médicament sont nécessaires."); return; }
    setAjoutOrdoEnCours(true);
    setErreur("");
    try {
      const response = await fetch("/api/ordonnances", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...nouvelleOrdo, medicaments: [nouvelleOrdo.medicamentNom] }) });
      if (!response.ok) throw new Error("L'ordonnance n'a pas pu être enregistrée.");
      const ordonnance = await response.json();
      setOrdonnanceIdSession(ordonnance.id);
      setOrdonnanceNumeroSession("");
      setOrdonnancesSelectionnees([ordonnance.id]);
      setOrdonnanceEnAttente(false);
      setOrdonnancesDisponibles((actuelles) => [...actuelles.filter((o) => o.id !== ordonnance.id), ordonnance].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
      setAjoutOrdonnanceOuvert(false);
    } catch (error) { setErreur(error instanceof Error ? error.message : "Erreur d'enregistrement"); }
    finally { setAjoutOrdoEnCours(false); }
  }

  function enregistrerSelection() {
    if(focusAccueil&&(!brouillonCharge||selectionHorsFocus)){setErreur("Une sélection est masquée par les filtres. Affiche les animaux et vaccins sélectionnés avant d’enregistrer.");return;}
    if (!ordonnanceSessionDateValide) { setErreur("L’ordonnance sélectionnée est postérieure à la séance ou n’est plus disponible."); return; }
    if (!dateSession || !executant.trim() || (groupesSession.length === 0 && soinsEnAttente.length === 0)) {
      setErreur("Indique la date, l’exécutant et sélectionne au moins un acte.");
      return;
    }
    const defauts = administrationsParDefaut();
    const administrations = Object.fromEntries(groupesSession.map((g) => [g.cle,
      administrationComplete(defauts[g.cle]) ? defauts[g.cle] : administrationAConfirmer(g.actes[0].ligne.cellules[g.etape.id], g.etape, ajustements[g.cle]),
    ]));
    setAjustements(administrations);
    setErreur("");
    if (groupesSession.some((g) => !administrationComplete(defauts[g.cle]))) {
      setDonneesManquantes(true);
      return;
    }
    void validerSession(administrations);
  }

  async function validerSession(administrations = ajustements) {
    if (enregistrementVerrou.current || repriseBloquee) return;
    setErreur("");
    const voieManquante = groupesSession.find((groupe) => !administrations[groupe.cle]?.voie.trim());
    if (voieManquante) {
      setErreur(`Indique la voie pour ${voieManquante.bloc.nom} — ${voieManquante.etape.label}.`);
      return;
    }
    if (groupesSession.some(g=>!doseValide(administrations[g.cle]?.dose ?? "", administrations[g.cle]?.uniteDosage ?? ""))) {setErreur("Vérifie les doses et unités."); return;}
    enregistrementVerrou.current = true;
    setEnregistrement(true);
    const enregistres = new Set<string>();
    try {
      for (const groupe of groupesSession) {
        if (groupe.actes.every((acte) => vaccinationsTerminees.current.has(acte.cle))) continue;
        const administration = administrations[groupe.cle];
        const animalIds = groupe.actes.map((acte) => acte.ligne.animalId);
        const medicamentId = groupe.etape.medicamentId!;
        const medicamentNom = groupe.etape.medicamentNom || groupe.bloc.nom;
        const dose = lireDose(administration.dose);
        const reponse = await fetch("/api/evenements/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            animalIds,
            date: dateSession,
            type: "Vaccination",
            symptomes: [{ libelle: "Vaccination", typeEvenementId: null }],

            description: groupe.etape.label || null,
            traitements: [{
              medicamentId,
              medicamentNom,
              voie: administration.voie.trim(),
              executant: executant.trim(),
              dose,
              uniteDosage: normaliserUniteDose(administration.uniteDosage) || null,
              doseUnique: true,
              ordonnanceNumero: ordonnanceNumeroSession.trim() || null,
              ordonnanceId: ordonnanceIdSession || null,
              ordonnanceAAssocier: ordonnanceEnAttente && !ordonnanceNumeroSession.trim() && !ordonnanceIdSession,
            }],
            ...(groupe.actes.every((acte) => acte.ligne.cellules[groupe.etape.id]?.rattachementProtocoleAutorise)
              && groupe.etape.protocoleId
              ? { vaccinationSession: {
                  protocoleId: groupe.etape.protocoleId,
                  vaccin: medicamentNom,
                  medicamentId,
                  voie: administration.voie.trim(),
                  dose,
                  animaux: groupe.actes.map((acte) => ({
                    animalId: acte.ligne.animalId,
                    etapeProtocoleId: groupe.etape.id,
                    gestationId: acte.ligne.gestationId,
                    typeInjection: null,
                  })),
                } }
              : {}),
          }),
        });
        if (!reponse.ok) {
          const detail = await reponse.json().catch(() => ({}));
          throw new Error(detail.error || `Échec pour ${groupe.bloc.nom} — ${groupe.etape.label}`);
        }
        groupe.actes.forEach((acte) => { enregistres.add(acte.cle); vaccinationsTerminees.current.add(acte.cle); });
      }
      for (const i of pendingIndexes(soinsEnAttente.length, soinsTermines.current)) {
        const reponse = await fetch("/api/evenements/batch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(soinsEnAttente[i]) });
        if (!reponse.ok) { const detail = await reponse.json().catch(() => ({})); throw new Error(detail.error || `Échec du traitement ${i + 1}`); }
        soinsTermines.current = markCompleted(soinsTermines.current, i);
        setSoinsEnregistres(new Set(soinsTermines.current));
      }
      setSoinsEnAttente([]);
      setSoinsEnregistres(new Set());
      soinsTermines.current.clear();
      vaccinationsTerminees.current.clear();
      viderBrouillon();
      setDonneesManquantes(false);
      router.refresh();
    } catch (cause) {
      if (enregistres.size > 0) setActesSelectionnes((actuels) => new Set([...actuels].filter((cle) => !enregistres.has(cle))));
      if (hasUncertainWrite(cause)) {
        setRepriseBloquee(true);
        setErreur("Connexion interrompue : vérifie les actes dans le carnet sanitaire avant toute nouvelle tentative, pour éviter un doublon.");
      } else {
        setErreur(cause instanceof Error ? cause.message : "La séance n’a pas pu être enregistrée.");
      }
    } finally {
      enregistrementVerrou.current = false;
      setEnregistrement(false);
    }
  }

  async function ouvrirOrdonnancesHistorique(cle: string, nomVaccin: string, dateInjection: string) {
    setActeOrdonnanceEnEdition(cle);
    setOrdonnanceHistoriqueId("");
    setOrdonnancesHistorique([]);
    setErreur("");
    setChargementOrdonnancesHistorique(true);
    try {
      const response = await fetch("/api/ordonnances/for-medicament?nom=" + encodeURIComponent(nomVaccin) + "&date=" + encodeURIComponent(dateInjection.slice(0, 10)));
      if (!response.ok) throw new Error("Impossible de charger les ordonnances");
      const items = await response.json();
      setOrdonnancesHistorique(Array.isArray(items) ? items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) : []);
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Chargement impossible");
    } finally {
      setChargementOrdonnancesHistorique(false);
    }
  }

  async function rattacherOrdonnanceHistorique(sourceType: "VACCINATION" | "TRAITEMENT", sourceId: string | null) {
    if (!sourceId || !ordonnanceHistoriqueId) return;
    setRattachementEnCours(true);
    setErreur("");
    try {
      const response = await fetch("/api/ordonnances/rattacher-acte", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceType, sourceId, ordonnanceId: ordonnanceHistoriqueId }),
      });
      const detail = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(detail.error || "Association impossible");
      setActeOrdonnanceEnEdition(null);
      setOrdonnanceHistoriqueId("");
      router.refresh();
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Association impossible");
    } finally {
      setRattachementEnCours(false);
    }
  }

  async function enregistrerRattachement(cible: {
    sourceType: "VACCINATION" | "TRAITEMENT";
    sourceId: string | null;
    protocoleId: string;
    protocoleLieAuVelage: boolean;
    gestationId: string | null;
  }, etapeProtocoleId: string, fermer: () => void) {
    if (!cible.sourceId || !etapeProtocoleId) return;
    setRattachementEnCours(true);
    setErreur("");
    try {
      const reponse = await fetch(cible.sourceType === "TRAITEMENT"
        ? `/api/traitements/${cible.sourceId}/rattachement-vaccinal`
        : `/api/vaccinations/${cible.sourceId}/rattachement`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          protocoleId: cible.protocoleId,
          etapeProtocoleId,
          gestationId: cible.protocoleLieAuVelage ? cible.gestationId : null,
          ...(ordonnanceIdSession ? { ordonnanceId: ordonnanceIdSession } : {}),
        }),
      });
      const detail = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new Error(detail.error || "Le rattachement n’a pas pu être enregistré.");
      fermer();
      setEtapeChoisie("");
      router.refresh();
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : "Le rattachement n’a pas pu être enregistré.");
    } finally {
      setRattachementEnCours(false);
    }
  }


  // Correction par lot : choix explicite des actes, aucune nouvelle injection créée.
  const blocsCorrection = blocs.filter((bloc) => bloc.protocoleId && bloc.sousColonnes.length > 0 && bloc.medicamentId);
  const blocCorrection = blocsCorrection.find((bloc) => bloc.cle === lotVaccinId);
  const actesCorrection = blocCorrection ? lignes.flatMap((ligne) => ligne.actes
    .filter((acte) => acte.medicamentId === blocCorrection.medicamentId && acte.sourceId)
    .map((acte) => ({ ...acte, animalId: ligne.animalId, numero: ligne.nutrav, nomAnimal: ligne.nom,
      cle: `${acte.sourceType}:${acte.sourceId}` })))
    .filter((acte, index, tous) => tous.findIndex((a) => a.cle === acte.cle) === index)
    .sort((a, b) => a.numero.localeCompare(b.numero, "fr", { numeric: true }) || new Date(a.date).getTime() - new Date(b.date).getTime())
    : [];
  async function corrigerLot() {
    if (!blocCorrection?.protocoleId || !lotEtapeId || lotEnCours) return;
    const etape = blocCorrection.sousColonnes.find((candidate) => candidate.id === lotEtapeId);
    if (!etape) return;
    const choisis = actesCorrection.filter((acte) => lotSelection.has(acte.cle)
      && medicamentCompatibleAvecEtape({ etapes: blocCorrection.etapes.map((item) => ({ id: item.id, reference: item.reference, medicaments: item.medicamentIds.map((medicamentId) => ({ medicamentId })) })) }, etape.id, acte.medicamentId!));
    if (!choisis.length) return;
    if (!window.confirm(`Modifier uniquement l'étape de ${choisis.length} acte(s) ${blocCorrection.nom} en « ${etape.label} » ? Les dates et les produits resteront inchangés.`)) return;
    setLotEnCours(true); setLotErreur(""); setLotRapport("");
    let reussis = 0;
    for (const acte of choisis) {
      try {
        const reponse = await fetch(acte.sourceType === "TRAITEMENT"
          ? `/api/traitements/${encodeURIComponent(acte.sourceId!)}/rattachement-vaccinal`
          : `/api/vaccinations/${encodeURIComponent(acte.sourceId!)}/rattachement`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ protocoleId: blocCorrection.protocoleId, etapeProtocoleId: etape.id,
            gestationId: blocCorrection.protocoleLieAuVelage ? acte.gestationId : null }),
        });
        if (!reponse.ok) {
          const data = await reponse.json().catch(() => ({}));
          throw new Error(data.error || `Échec pour ${acte.numero}`);
        }
        reussis++;
      } catch (error) {
        setLotErreur(error instanceof Error ? error.message : "Erreur de correction.");
        break;
      }
    }
    setLotRapport(`${reussis} acte(s) modifié(s) sur ${choisis.length}. Aucune injection ajoutée.`);
    setLotEnCours(false);
    if (reussis) { setLotSelection(new Set()); router.refresh(); }
  }

  function ouvrirHistorique(ligne: Ligne, bloc: Bloc, etape: SousColonne) {
    setEtapeChoisie("");
    setActeEnEdition(null);
    setErreur("");
    setPanneauHistorique({ animalId: ligne.animalId, blocCle: bloc.cle, etapeId: etape.id });
  }

  function infosAuSurvol(ligne: Ligne) {
    const infos = [`Âge : ${formatAgeTerrain(ligne.danaisIso)}`];
    const mere = [ligne.mereNom, ligne.mereNutrav].filter(Boolean).join(" · ");
    if (colonnesMasquees.has("mere") && mere) infos.push(`Mère : ${mere}`);
    return infos.join("\n");
  }

  function renduControleVaccinal(controle: AlerteVaccinale[]) {
    return controle.map(a=><div key={`${a.vaccin}|${a.motif}|${a.velage??"cours"}`} title={a.detail} className={`rounded border px-1 py-1 text-center text-[10px] font-bold ${a.motif==="A_PREVOIR"?"border-yellow-500 bg-yellow-50 text-yellow-950":a.motif==="TRACE_MANQUANTE"?"border-orange-500 bg-orange-50 text-orange-950":a.velage||a.motif==="A_VERIFIER"||a.motif==="HORS_FENETRE"?"border-amber-500 bg-amber-50 text-amber-950":"border-red-700 bg-red-100 text-red-950"}`}>{a.velage?`Vêlage ${afficherDate(a.velage)} · vérifier`:a.motif==="RETARD"?`En retard · ${a.limite?afficherDate(a.limite):"à vérifier"}`:a.motif==="FIN_PROCHE"?`Fin proche ${a.limite?afficherDate(a.limite):""}`:a.motif==="TRACE_MANQUANTE"?`À vérifier ${a.limite?afficherDate(a.limite):""}`:a.motif==="A_PREVOIR"?`À prévoir dès ${a.debut?afficherDate(a.debut):""}`:"À vérifier"}</div>);
  }

  function renduCellule(cellule: CelluleGrille | undefined, ligne: Ligne, etape: SousColonne) {
    const bloc = blocs.find((item) => item.sousColonnes.some((sousColonne) => sousColonne.id === etape.id));
    const controle = bloc && bloc.sousColonnes[bloc.sousColonnes.length-1]?.id === etape.id ? alertesBloc(ligne,bloc).filter(a=>!alerteDejaPresentee(a,bloc.sousColonnes.map(e=>ligne.cellules[e.id]))) : [];
    // Une alerte de contrôle n'est PAS une case sélectionnable : elle reste lisible
    // même si la grille n'a produit aucune cellule pour ce médicament.
    if (!cellule) return controle.length ? <div className="space-y-0.5">{renduControleVaccinal(controle)}</div> : <span className="text-gray-300">—</span>;
    const echeance = echeancesParCase.get(cleActe(ligne.animalId, etape.id));
    const gestion = !cellule.aValider && etape.protocoleId && echeance ? echeance : null;
    const annulee = gestion ? annulations.has(cleAnnulation(gestion)) : false;
    const selectionne = actesSelectionnes.has(cleActe(ligne.animalId, etape.id));
    const disponible = celluleVaccinaleSelectionnable(cellule, etape.medicamentId);
    // Seules les preuves acceptées par la grille peuvent apparaître en vert sous cette étape.
    const historiqueEtape = cellule.actes;
    const tousLesActes = historiqueEtape.map((acte) => afficherDate(acte.date)).join(", ");
    const historiqueDoseUniqueGestation = bloc?.protocoleLieAuVelage && bloc.sousColonnes.length === 1 && etape.cycle !== "ENTRETIEN"
      ? ligne.actes.filter((acte) => acte.medicamentId === etape.medicamentId)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      : [];
    const historiqueSurvol = historiqueDoseUniqueGestation.length
      ? `Historique : ${historiqueDoseUniqueGestation.slice(0, 2).map((acte) => afficherDate(acte.date)).join(" · ")}${historiqueDoseUniqueGestation.length > 2 ? ` (+${historiqueDoseUniqueGestation.length - 2} ancienne(s))` : ""}`
      : `Historique : ${tousLesActes}`;
    const datesInitiales = datesCompactes(historiqueEtape, anneesFiltre, 1);
    const historique = historiqueEtape.length > 0 && bloc
      ? <button type="button" title={`${historiqueSurvol} — voir ou corriger l’étape`} aria-label={`Ouvrir l’historique ${etape.label || "vaccinal"} : ${tousLesActes}`} onClick={() => ouvrirHistorique(ligne, bloc, etape)} className="flex w-full items-center justify-center gap-x-1 rounded border border-green-600 bg-green-100 px-1 py-0.5 font-bold text-green-950 hover:bg-green-200">
          <span className="text-base leading-none">✓</span>
          {datesInitiales.total === 0 ? <span className="text-[10px]">ancien</span> : <>{datesInitiales.libelles.map((libelle) => <span key={libelle} className="text-[11px]">{libelle}</span>)}{datesInitiales.reste > 0 && <span className="text-[10px] font-black">+{datesInitiales.reste}</span>}</>}
        </button>
      : null;

    const prochaine = cellule.aValider ? null : cellule.statut === "FAIT" ? cellule.prochaine : cellule.statut !== "VIDE" && cellule.fenetre
      ? { statut: cellule.statut, fenetre: cellule.fenetre }
      : null;
    const saisieLibre = etape.protocoleId === null && !cellule.aValider;
    // Une première injection liée au vêlage a une véritable date limite, pas seulement un début.
    const premiereEtape = !!cellule.sansDateLimite || bloc?.sousColonnes[0]?.id === etape.id && etape.cycle !== "ENTRETIEN" && !bloc?.protocoleLieAuVelage;
    const action = annulee ? <button type="button" className="block w-full text-center text-[10px] font-semibold text-slate-600" title="Gérer l’échéance annulée" onClick={() => setActionGestion(gestion)}>Échéance annulée</button>
      : modeAnnulation && gestion && prochaine ? (() => {
        const cle = cleAnnulation(gestion);
        const cochee = echeancesChoisies.has(cle);
        const libelle = libelleFenetreVaccinale(prochaine.statut, prochaine.fenetre.debut, prochaine.fenetre.fin, premiereEtape);
        return <button type="button" aria-pressed={cochee} aria-label={`Choisir l’échéance à annuler : ${gestion.medicamentNom} · ${ligne.nutrav} · ${etape.label}`} onClick={() => setEcheancesChoisies((actuelles) => {
          const suivantes = new Set(actuelles);
          if (suivantes.has(cle)) suivantes.delete(cle);
          else suivantes.add(cle);
          return suivantes;
        })} className={`min-h-10 w-full rounded border px-1 text-[10px] font-semibold ${cochee ? "border-red-800 bg-red-100 text-red-950 ring-1 ring-red-800" : "border-slate-300 bg-white text-slate-700"}`}>{cochee ? "☑" : "☐"} {libelle.statut} {libelle.date}</button>;
      })() : modeAnnulation ? null : prochaine ? (() => {
      const finProche = !cellule.sansDateLimite && finFenetreProche(prochaine.statut,prochaine.fenetre.fin);
      const libelle = libelleFenetreVaccinale(prochaine.statut, prochaine.fenetre.debut, prochaine.fenetre.fin, premiereEtape);
      if(finProche)libelle.statut="Fin proche";
      if(cellule.sansDateLimite && prochaine.statut==="A_FAIRE")libelle.statut="Prêt";
      return <button type="button" disabled={!disponible} aria-pressed={selectionne} onClick={() => basculerActe(ligne, etape)} title={cellule.statut === "FAIT" ? "Prochaine échéance : ajouter ou retirer des vaccinations à enregistrer" : disponible ? "Ajouter ou retirer des vaccinations à enregistrer" : "Médicament à renseigner"} className={`flex w-full items-center justify-center gap-1 rounded border px-1 py-0.5 ${classeStatutVaccinal[finProche?"EN_RETARD":prochaine.statut]} ${selectionne ? "ring-2 ring-slate-800" : ""} disabled:cursor-not-allowed disabled:opacity-50`}><span className={`${cellule.statut === "FAIT" ? "text-[11px]" : "text-xl"} font-black leading-none`}>{selectionne ? "☑" : cellule.statut === "FAIT" ? "→" : "☐"}</span><span className="text-[10px] font-semibold leading-tight">{libelle.statut && <span className="block">{libelle.statut}</span>}<span className="block">{libelle.date}</span></span></button>;
    })() : saisieLibre
      ? <div className="text-center text-[10px] text-gray-600"><span className="block">Sans protocole</span><button type="button" disabled={!disponible} aria-pressed={selectionne} onClick={() => basculerActe(ligne, etape)} title="Enregistrer une vaccination faite sans échéance calculée" className={`mt-0.5 min-h-9 rounded border border-gray-400 bg-gray-50 px-2 font-semibold text-gray-800 ${selectionne ? "ring-2 ring-gray-700" : ""} disabled:cursor-not-allowed disabled:opacity-50`}>{selectionne ? "☑" : "+"} enregistrer</button></div>
      : null;
    const uniquementAnciens = cellule.historiquesAValider.length > 0 && cellule.historiquesAValider.every(h=>(h.raison.startsWith("Acte réel rattaché à une autre gestation") || h.raison.startsWith("Acte ancien antérieur à la saillie")));
    const aRattacher = cellule.historiquesAValider.length > 0 && bloc
      ? <button type="button" title={uniquementAnciens ? "Ancien cycle : voir les injections sans valider la gestation actuelle" : "Historique à rattacher"} onClick={() => ouvrirHistorique(ligne, bloc, etape)} className={uniquementAnciens ? "vaccin-print-hidden block w-full text-center text-[10px] text-slate-600 underline" : "vaccin-print-hidden flex min-h-9 w-full items-center justify-center rounded border-2 border-amber-700 bg-amber-50 px-1 text-[11px] font-bold text-amber-950"}>{uniquementAnciens ? "Historique" : "À rattacher"}</button>
      : null;

    const libellesCriteres = {
      CATEGORIE: "catégorie", SEXE: "sexe", GESTATION: "gestation", RANG_VELAGE: "rang de vêlage", LOT: "lot",
    } as const;
    const raisonsHorsCible = cellule.raisonsHorsCible ?? [];
    const motifSansEcheance = !cellule.aValider && cellule.statut === "VIDE" && !historiqueEtape.length && cellule.motifSansEcheance
      ? cellule.motifSansEcheance === "HORS_CIBLE"
        ? <details className="text-center text-[10px] text-gray-500">
            <summary className="cursor-pointer list-none text-gray-400" aria-label="Hors cible : consulter les critères du protocole" title="Hors cible : consulter les critères">—</summary>
            <div className="mt-1 space-y-1 border-t border-gray-200 pt-1 text-left font-normal"><p className="font-semibold">Hors cible : {raisonsHorsCible.length ? [...new Set(raisonsHorsCible.map((raison) => libellesCriteres[raison.critere]))].join(", ") : "vérifier"}</p>
              {raisonsHorsCible.length
                ? raisonsHorsCible.map((raison, index) => <p key={index}>{raison.detail}</p>)
                : <p>Vérifie la catégorie, le sexe, la gestation, le lot et le rang de vêlage définis dans le protocole.</p>}
              <p className="font-semibold">Aucune vaccination n’est déduite de cette exclusion.</p>
            </div>
          </details>
        : <span role="status" title={cellule.motifSansEcheance === "ACQUIS_SANS_PREUVE"
          ? "Le protocole porte un statut acquis, mais aucune injection correspondante n'a été retrouvée dans l'historique reconnu. À contrôler avant toute correction."
          : "La planification ne peut pas être établie à partir des données actuelles. Vérifier les dates, le protocole et les anciens statuts."}
          className="block rounded border border-amber-500 bg-amber-50 px-1 py-1 text-center text-[10px] font-semibold text-amber-950">
          {cellule.motifSansEcheance === "ACQUIS_SANS_PREUVE" ? "Statut acquis sans acte · vérifier" : "Calcul à confirmer"}
        </span>
      : null;
    const horsProgramme = cellule.horsProgramme && !cellule.aValider
      ? <span title="Âge maximal de démarrage défini par l'élevage, sans vaccination enregistrée" className="block rounded border border-slate-300 bg-slate-50 px-1 py-1 text-center text-[10px] font-semibold text-slate-600">Âge limite dépassé · vérifier</span>
      : null;
    if (!historique && !action && !aRattacher && !horsProgramme && !motifSansEcheance && controle.length===0) return <span className="text-gray-300">—</span>;
    return <div className="space-y-0.5" onContextMenu={gestion && !modeAnnulation ? (event) => {
      event.preventDefault();
      setActionGestion(gestion);
    } : undefined}>
      {renduControleVaccinal(controle)}
      {historique}
      {aRattacher}
      {motifSansEcheance}
      {horsProgramme}
      {action}
      {selectionne && cellule.statut === "FAIT" && !cellule.prochaine && <span className="block rounded border border-slate-700 px-1 text-center text-[10px] font-bold text-slate-900 ring-2 ring-slate-700">+ nouvelle</span>}
    </div>;
  }

  function renduPanneauHistorique() {
    if (!panneauHistorique) return null;
    const ligne = lignes.find((item) => item.animalId === panneauHistorique.animalId);
    const bloc = blocs.find((item) => item.cle === panneauHistorique.blocCle);
    const etapeCliquee = bloc?.sousColonnes.find((item) => item.id === panneauHistorique.etapeId);
    if (!ligne || !bloc || !etapeCliquee) return null;
    // Identité RÉELLE du médicament de la colonne : deux vaccins d'un même protocole ne partagent jamais leur historique.
    const medicamentId = etapeCliquee.medicamentId ?? bloc.medicamentId;
    const nomVaccin = etapeCliquee.medicamentNom ?? bloc.nom;
    // Source unique : les actes réels unifiés (Vaccination + Traitement VACCIN) de lib/vaccine-acts.ts.
    const actesDuProduit = actesDuVaccin(ligne.actes, { id: medicamentId, nom: nomVaccin });
    const aRattacher = ligne.cellules[etapeCliquee.id]?.historiquesAValider ?? [];
    const actesEtape = ligne.cellules[etapeCliquee.id]?.actes ?? [];
    const actesVaccin = ligne.actes.filter((acte) => actesDuProduit.includes(acte)
      || aRattacher.some((historique) => memeActeVaccinal(acte, historique))
      || actesEtape.some((preuve) => memeActeVaccinal(acte, preuve)));
    const configEtapes = { etapes: bloc.etapes.map((item) => ({ id: item.id, reference: item.reference, medicaments: item.medicamentIds.map((idMedicament) => ({ medicamentId: idMedicament })) })) };
    const etapeDe = (acte: ActeHistorique) => {
      return bloc.sousColonnes.find((colonne) => ligne.cellules[colonne.id]?.actes.some((preuve) => memeActeVaccinal(acte, preuve)))
        ?? bloc.sousColonnes.find((colonne) => ligne.cellules[colonne.id]?.historiquesAValider.some((historique) =>
          historique.raison.startsWith("Acte réel rattaché à une autre gestation") && memeActeVaccinal(acte, historique))) ?? null;
    };
    const nonRattaches = actesVaccin.filter((acte) => !etapeDe(acte)).length;
    const cleEdition = (acte: ActeHistorique) => `${acte.sourceType}:${acte.sourceId}`;
    const fermer = () => { setPanneauHistorique(null); setActeOrdonnanceEnEdition(null); setActeEnEdition(null); setEtapeChoisie(""); setErreur(""); };
    // Une étape déjà faite n'est jamais verrouillée : on peut ajouter une nouvelle administration.
    const etapesNouvelleAdministration = bloc.protocoleId && medicamentId
      ? bloc.sousColonnes.filter((candidate) => medicamentCompatibleAvecEtape(configEtapes, candidate.id, medicamentId))
      : [];
    const ajouterNouvelleAdministration = (etape: SousColonne) => {
      setActesSelectionnes((actuels) => new Set(actuels).add(cleActe(ligne.animalId, etape.id)));
      fermer();
    };
    return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label={`Historique — ${nomVaccin}`}><div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
      <h2 className="text-lg font-black text-gray-900">Historique — {nomVaccin}</h2>
      <p className="text-sm font-bold text-gray-700">{ligne.nutrav} {ligne.nom}</p>
      {bloc.protocoleNom && <p className="text-xs text-gray-500">Protocole : {bloc.protocoleNom}</p>}
      {nonRattaches > 0 && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-950">Regarde toutes les dates avant de décider ce que chacune représente : {nonRattaches} acte(s) à rattacher.</p>}
      <ul className="mt-3 divide-y rounded-xl border">
        {actesVaccin.length === 0 && <li className="p-3 text-sm text-gray-500">Aucun acte enregistré pour ce vaccin.</li>}
        {actesVaccin.map((acte) => {
          const sousColonne = etapeDe(acte);
          const details = [voieCourte(acte.voie), acte.dose == null ? null : `${String(acte.dose).replace(".", ",")}${acte.uniteDosage ? ` ${acte.uniteDosage}` : ""}`].filter(Boolean).join(" · ");
          const cle = cleEdition(acte);
          const enEdition = acteEnEdition === cle;
          const compatibles = bloc.sousColonnes.filter((candidate) => !acte.medicamentId || medicamentCompatibleAvecEtape(configEtapes, candidate.id, acte.medicamentId));
          return <li key={`${cle}-${acte.date}`} className="p-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <b className="tabular-nums">{afficherDate(acte.date)}</b>
              {sousColonne
                ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">{sousColonne.label || "Injection"}</span>
                : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">À rattacher</span>}
              {!sousColonne && <span className="text-xs text-gray-600">{acte.vaccin}</span>}
              {details && <span className="text-xs text-gray-600">{details}</span>}
              <span className="text-[10px] text-gray-400">{acte.sourceType === "TRAITEMENT" ? "Traitement" : "Vaccination"}</span>
              {bloc.protocoleId && acte.sourceId && !enEdition && <button type="button" disabled={rattachementEnCours} onClick={() => { setActeEnEdition(cle); setEtapeChoisie(""); setErreur(""); }} className="ml-auto min-h-8 rounded-lg border px-2 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50">{sousColonne ? "Modifier l’étape" : "Choisir l’étape"}</button>}
              {acte.sourceId && <button type="button" disabled={rattachementEnCours} onClick={() => void ouvrirOrdonnancesHistorique(cle, nomVaccin, acte.date)} className="min-h-8 rounded-lg border border-green-700 px-2 text-xs font-semibold text-green-800">Associer ordonnance</button>}
            </div>
            {acteOrdonnanceEnEdition === cle && <div className="mt-2 space-y-2 rounded-lg border border-green-200 bg-green-50 p-2">
              <p className="text-xs font-semibold text-green-950">Associer à cet acte existant — aucune nouvelle injection</p>
              {chargementOrdonnancesHistorique ? <p className="text-xs">Chargement…</p> : <select aria-label="Ordonnance à associer" value={ordonnanceHistoriqueId} onChange={(event) => setOrdonnanceHistoriqueId(event.target.value)} className="w-full rounded border bg-white p-2 text-sm">
                <option value="">Choisir une ordonnance</option>
                {ordonnancesHistorique.map((ordonnance) => <option key={ordonnance.id} value={ordonnance.id}>{ordonnance.numero || "Sans numéro"} · {new Date(ordonnance.date).toLocaleDateString("fr-FR")} · {ordonnance.veterinaireNom || "Vétérinaire non renseigné"}</option>)}
              </select>}
              <div className="flex gap-2"><button type="button" disabled={!ordonnanceHistoriqueId || rattachementEnCours} onClick={() => void rattacherOrdonnanceHistorique(acte.sourceType, acte.sourceId)} className="rounded bg-green-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Confirmer le rattachement</button><button type="button" onClick={() => setActeOrdonnanceEnEdition(null)} className="rounded border bg-white px-3 py-2 text-xs">Annuler</button></div>
            </div>}
            {enEdition && <div className="mt-2 rounded-lg bg-gray-50 p-2">
              {compatibles.length === 0
                ? <p className="text-sm text-amber-950">Aucune étape compatible avec ce médicament dans ce protocole</p>
                : <div className="grid gap-1">{compatibles.map((candidate) => <button key={candidate.id} type="button" disabled={rattachementEnCours} aria-pressed={etapeChoisie === candidate.id} onClick={() => setEtapeChoisie(candidate.id)} className={`min-h-9 rounded-lg border bg-white px-3 text-left text-sm font-semibold hover:bg-gray-50 disabled:opacity-50 ${etapeChoisie === candidate.id ? "border-green-700 bg-green-50" : ""}`}>{candidate.label || "Injection"}{sousColonne?.id === candidate.id ? " (actuelle)" : ""}</button>)}</div>}
              <div className="mt-2 flex gap-2"><button type="button" disabled={rattachementEnCours || !etapeChoisie || etapeChoisie === sousColonne?.id} onClick={() => void enregistrerRattachement({ sourceType: acte.sourceType, sourceId: acte.sourceId, protocoleId: bloc.protocoleId!, protocoleLieAuVelage: bloc.protocoleLieAuVelage, gestationId: acte.gestationId ?? ligne.gestationId }, etapeChoisie, () => setActeEnEdition(null))} className="min-h-9 flex-1 rounded-lg bg-green-800 text-sm font-semibold text-white disabled:opacity-50">Enregistrer</button><button type="button" disabled={rattachementEnCours} onClick={() => { setActeEnEdition(null); setEtapeChoisie(""); }} className="min-h-9 rounded-lg border bg-white px-3 text-sm font-semibold">Annuler</button></div>
            </div>}
          </li>;
        })}
      </ul>
      {etapesNouvelleAdministration.length > 0 && <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-2">
        <p className="text-sm font-semibold text-green-950">Nouvelle administration</p>
        <p className="mb-2 text-[11px] text-green-900">Ajoute un nouvel acte à la séance (date et exécutant de la séance) ; les anciennes dates ne changent pas.</p>
        <div className="flex flex-wrap gap-1">{etapesNouvelleAdministration.map((candidate) => <button key={candidate.id} type="button" onClick={() => ajouterNouvelleAdministration(candidate)} className="min-h-9 rounded-lg border border-green-700 bg-white px-3 text-sm font-semibold text-green-900">+ {candidate.label || "Injection"}</button>)}</div>
      </div>}
      {erreur && <p className="mt-3 text-sm font-semibold text-red-700">{erreur}</p>}
      <button type="button" disabled={rattachementEnCours} onClick={fermer} className="mt-4 min-h-11 w-full rounded-lg border font-semibold text-gray-700 disabled:opacity-50">Fermer</button>
    </div></div>;
  }

  function renduPanneauNonClasses() {
    if (!historiqueNonClasseAnimalId) return null;
    const ligne = lignes.find((item) => item.animalId === historiqueNonClasseAnimalId);
    if (!ligne) return null;
    const actesNonClasses = nonClassesParAnimal.get(ligne.animalId) ?? [];
    return <div className="vaccin-print-hidden fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label="Actes vaccinaux non classés">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
        <h2 className="text-lg font-black text-gray-900">Actes vaccinaux non classés</h2>
        <p className="text-sm font-bold text-gray-700">{ligne.nutrav} {ligne.nom}</p>
        <p className="mt-2 text-xs text-gray-600">Ces actes réels restent dans le carnet sanitaire. Aucune étape du tableau ne leur est attribuée automatiquement.</p>
        <ul className="mt-3 divide-y rounded-xl border">{actesNonClasses.map((acte, index) => <li key={`${acte.sourceType}:${acte.sourceId ?? index}:${acte.date}`} className="p-3 text-sm">
          <b className="tabular-nums">{afficherDate(acte.date)}</b> · {acte.vaccin} <span className="text-xs text-gray-500">({acte.sourceType === "TRAITEMENT" ? "Traitement" : "Vaccination"})</span>
        </li>)}</ul>
        <Link href={`/troupeau/${ligne.nutrav}`} className="mt-3 inline-block text-sm font-semibold text-green-800 underline">Voir le carnet de l’animal</Link>
        <button type="button" onClick={() => setHistoriqueNonClasseAnimalId(null)} className="mt-4 min-h-11 w-full rounded-lg border font-semibold text-gray-700">Fermer</button>
      </div>
    </div>;
  }

  // Séance de travail : un soin non vaccinal (ex. bolus) appliqué au même lot, même date, même exécutant.
  const animauxDuLot = useMemo(() => {
    const ids = new Set([...animauxSelectionnes, ...actes.map((acte) => acte.ligne.animalId)]);
    return lignes.filter((ligne) => ids.has(ligne.animalId));
  }, [actes, animauxSelectionnes, lignes]);

  async function ouvrirSoin() {
    if (animauxDuLot.length === 0) {
      setErreur("Sélectionne d’abord des animaux ou des vaccinations.");
      return;
    }
    setErreur("");
    setSoinMessage("");
    setSoinMedicament(null);
    setSoinVoie("");
    setSoinDose("");
    setSoinUnite("");
    setSoinModifierAnimaux(false);
    setSoinAnimaux(new Set(animauxDuLot.map((ligne) => ligne.animalId)));
    setSoinOuvert(true);
    if (medicamentsSoins.length === 0) {
      try {
        const liste = await fetch("/api/medicaments").then((reponse) => reponse.json()) as (MedicamentOption & { actif: boolean })[];
        // Un soin n'est jamais un vaccin : les médicaments de catégorie VACCIN restent dans le tableau vaccinal.
        setMedicamentsSoins(liste.filter((medicament) => medicament.actif && medicament.categorie !== "VACCIN"));
      } catch {
        setErreur("Les médicaments n’ont pas pu être chargés.");
      }
    }
  }

  function enregistrerSoin() {
    if (!soinMedicament || soinAnimaux.size === 0) return;
    if(soinMedicament.temporaire && (!lireDose(soinDose)||!soinVoie.trim()||[soinViande,soinLait].some(v=>v!==""&&v!=="-1"&&(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v)))))){setErreur("Indique la dose réelle et la voie, vérifie les délais.");return;}
    if (!doseValide(soinDose,soinUnite)) {setErreur("Vérifie la dose et son unité."); return;}
    if (!dateSession || !executant.trim()) {
      setErreur("Indique la date et l’exécutant de la séance.");
      return;
    }
    setErreur("");
    try {
      const delais = resoudreDelaisMedicament(soinMedicament,soinVoie);
      const charge = construireChargeSoin({
        animalIds: [...soinAnimaux],
        date: dateSession,
        executant,
        medicamentId: soinMedicament.id,
        medicamentNom: soinMedicament.nom,
        voie: soinVoie.trim() || null,
        dose: lireDose(soinDose),
        uniteDosage: normaliserUniteDose(soinUnite) || null,
        delaiAttenteViandeJ: soinMedicament.temporaire ? (soinViande===""?null:Number(soinViande)) : delais.viande,
        delaiAttenteLaitJ: soinMedicament.temporaire ? (soinLait===""?null:Number(soinLait)) : delais.lait,
      });
      setSoinsEnAttente((actuels) => [...actuels, charge]);
      setSoinMessage(`${soinMedicament.nom} ajouté à la séance pour ${soinAnimaux.size} animal(aux).`);
      setSoinOuvert(false);
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : "Le soin n’a pas pu être enregistré.");
    }
  }

  function renduPanneauSoin() {
    if (!soinOuvert) return null;
    const fermer = () => { setSoinOuvert(false); setErreur(""); };
    return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label="Ajouter un soin ou traitement"><div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
      <h2 className="text-lg font-black text-gray-900">Ajouter un soin / traitement</h2>
      <p className="text-xs text-gray-500">Date {afficherDate(dateSession)} · exécutant {executant || "à renseigner"} — enregistré comme un traitement sanitaire normal, jamais comme un vaccin.</p>
      <div className="mt-3"><MedicamentPicker allowQuickCreate medicaments={medicamentsSoins} value={soinMedicament} onChange={(medicament) => { setSoinMedicament(medicament); setSoinViande(medicament?.delaiAttenteViandeJ?.toString()??"");setSoinLait(medicament?.delaiAttenteLaitJ?.toString()??""); if(medicament)setMedicamentsSoins(prev=>prev.some(m=>m.id===medicament.id)?prev:[...prev,medicament]); setSoinVoie(medicament?.voie ?? ""); setSoinDose(""); setSoinUnite(normaliserUniteDose(medicament?.uniteDosage)); }} /></div>
      {soinMedicament && <div className="mt-2 grid grid-cols-3 gap-2 text-xs font-semibold text-gray-700">
        <label>Voie<input value={soinVoie} onChange={(event) => setSoinVoie(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border px-2 text-sm font-normal" /></label>
        <label>Dose<input type="text" inputMode="decimal" value={soinDose} onChange={(event) => setSoinDose(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border px-2 text-sm font-normal" /></label>
        <label>Unité<DoseUnitSelect value={soinUnite} onChange={setSoinUnite} className="mt-1 min-h-10 w-full rounded-lg border px-2 text-sm font-normal"/></label>
      </div>}
      <div className="mt-3 rounded-lg bg-gray-50 p-2 text-sm">
        <div className="flex items-center gap-2"><b className="mr-auto">{soinAnimaux.size} animal(aux) du lot</b><button type="button" onClick={() => setSoinModifierAnimaux((actuel) => !actuel)} className="min-h-8 text-xs font-semibold text-green-800 underline">{soinModifierAnimaux ? "Terminé" : "Modifier les animaux"}</button></div>
        {soinModifierAnimaux && <div className="mt-2 grid max-h-48 gap-1 overflow-y-auto">{animauxDuLot.map((ligne) => <label key={ligne.animalId} className="flex min-h-9 cursor-pointer items-center gap-2"><input type="checkbox" checked={soinAnimaux.has(ligne.animalId)} onChange={() => basculerDansSet(setSoinAnimaux, ligne.animalId)} className="h-5 w-5 accent-green-700" />{ligne.nutrav} {ligne.nom}</label>)}</div>}
      </div>
      {erreur && <p className="mt-3 text-sm font-semibold text-red-700">{erreur}</p>}
      {soinMedicament && !soinMedicament.temporaire && <MedicationWithdrawalSummary delais={resoudreDelaisMedicament(soinMedicament,soinVoie)}/>}
      {soinMedicament?.temporaire&&<div className="grid grid-cols-2 gap-2 text-xs"><DelaiAttenteInput label="Viande" value={soinViande} onChange={setSoinViande}/><DelaiAttenteInput label="Lait" value={soinLait} onChange={setSoinLait}/></div>}
      <button type="button" disabled={!soinMedicament || soinAnimaux.size === 0 || soinEnCours} onClick={() => void enregistrerSoin()} className="mt-3 min-h-11 w-full rounded-lg bg-green-800 font-semibold text-white disabled:opacity-40">{soinEnCours ? "Enregistrement…" : `Ajouter à la séance (${soinAnimaux.size} animaux)`}</button>
      <button type="button" disabled={soinEnCours} onClick={fermer} className="mt-2 min-h-11 w-full rounded-lg border font-semibold text-gray-700 disabled:opacity-50">Annuler</button>
    </div></div>;
  }

  function preparerDepuisAgenda(groupe: GroupeAgenda) {
    const selection = selectionDepuisGroupeAgenda(groupe);
    setAnimauxSelectionnes(new Set(selection.animalIds));
    setActesSelectionnes(new Set(selection.actes));
    setUniquementSelection(true);
    const bloc = blocs.find((item) => item.sousColonnes.some((etape) => etape.id === groupe.actions[0]?.etapeId));
    if (bloc) changerModeVaccin(bloc.cle, "OUVERT");
    setVue("TABLEAU");
  }

  return (
    <section id="tableau-vaccinal-impression" className="rounded-2xl bg-white shadow-sm">
      {messageGestion && <p role="status" className="vaccin-print-hidden m-3 rounded-lg bg-slate-50 p-2 text-sm">{messageGestion}</p>}
      <dialog ref={dialogueGestion} onClose={() => setActionGestion(null)} className="vaccin-print-hidden fixed inset-0 m-auto w-[min(24rem,calc(100%-2rem))] rounded-xl border p-4 shadow-xl backdrop:bg-black/40" aria-labelledby="titre-options-echeance">
        {actionGestion && <>
          <h2 id="titre-options-echeance" className="font-bold">Gérer l’échéance</h2>
          <p className="mt-1 text-sm">{actionGestion.medicamentNom} · {actionGestion.nom || actionGestion.nutrav} · {afficherDate(actionGestion.dateMin)}</p>
          <p className="mt-1 text-sm text-slate-600">Ce choix s’applique sur cet appareil et ne modifie pas le carnet sanitaire.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => dialogueGestion.current?.close()} className="min-h-11 rounded border px-3">Fermer</button>
            {annulations.has(cleAnnulation(actionGestion))
              ? <button type="button" onClick={() => enregistrerAnnulation([actionGestion], false)} className="min-h-11 rounded border px-3 font-semibold">Réactiver l’échéance</button>
              : <button type="button" onClick={() => enregistrerAnnulation([actionGestion], true)} className="min-h-11 rounded border border-red-800 px-3 font-semibold text-red-900">Annuler cette échéance</button>}
          </div>
        </>}
      </dialog>
      {focusAccueil&&<div className="vaccin-print-hidden flex flex-wrap items-center gap-2 rounded-t-2xl border-b bg-green-50 px-3 py-2 text-sm text-green-950"><Link href="/accueil-v4" className="font-semibold">‹ Ma journée</Link><span className="flex-1">{focusAccueil.historique?"Vêlages antérieurs à vérifier":"Tous les statuts"} · {focusAccueil.titre}</span><button type="button" className="rounded border bg-white px-2 py-1 font-semibold" onClick={()=>{setCibleVide(false);setRecherche("");setVaccinModes({});setStatuts(new Set());setUniquementSelection(false);setTri(null);setDirectionTri(null)}}>Tout afficher</button>{focusAccueil.historique&&<Link href={`/sanitaire/vaccins?${new URLSearchParams({origine:"accueil-v4",focus:"all",...(focusAccueil.vaccin?{vaccin:focusAccueil.vaccin}:{})})}`} className="font-semibold underline">Retour aux échéances</Link>}{selectionHorsFocus&&<p role="alert" className="w-full rounded bg-amber-100 p-2 text-sm">Une sélection en cours est masquée par les filtres. Affiche-la avant d’enregistrer.</p>}</div>}
      {vue === "TABLEAU" && resumeVaccinFiltre && <p className="vaccin-print-hidden flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b px-3 py-1.5 text-xs font-semibold text-slate-700" aria-label={`Priorités du vaccin affiché : ${resumeVaccinFiltre.nom}`}>
        <span>{resumeVaccinFiltre.nom}</span>
        {resumeVaccinFiltre.enRetard > 0 && <span className="text-red-800 font-black">{resumeVaccinFiltre.enRetard} en retard</span>}
        {resumeVaccinFiltre.finProche > 0 && <span className="text-red-800">{resumeVaccinFiltre.finProche} fin proche</span>}
        {resumeVaccinFiltre.aFaire > 0 && <span className="text-orange-800">{resumeVaccinFiltre.aFaire} à faire</span>}
        {resumeVaccinFiltre.bientot > 0 && <span className="text-amber-800">{resumeVaccinFiltre.bientot} bientôt</span>}
        {resumeVaccinFiltre.aPrevoir > 0 && <span>{resumeVaccinFiltre.aPrevoir} plus tard</span>}
        {resumeVaccinFiltre.aVerifier > 0 && <span className="text-amber-800">{resumeVaccinFiltre.aVerifier} historique / calcul à vérifier</span>}
        {resumeVaccinFiltre.enRetard + resumeVaccinFiltre.aVerifier + resumeVaccinFiltre.finProche + resumeVaccinFiltre.aFaire + resumeVaccinFiltre.bientot + resumeVaccinFiltre.aPrevoir === 0 && <span>Aucune priorité sur les lignes affichées</span>}
      </p>}
      {messageBrouillon && <p role="status" className="vaccin-print-hidden m-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-950">{messageBrouillon}</p>}
      <h1 className="hidden text-lg font-black print:block">Tableau vaccinal</h1>
      <div className="vaccin-print-hidden px-3 pt-2"><button type="button" onClick={() => { setLotCorrectionOuvert(true); setLotErreur(""); setLotRapport(""); }} className="rounded-lg border border-green-800 px-3 py-2 text-sm font-semibold text-green-900">Modifier plusieurs injections (étape)</button></div>
      <div className="vaccin-print-hidden flex flex-wrap items-start gap-2 p-3">
        <div className="inline-flex min-h-10 rounded-lg border bg-white p-1 text-sm font-semibold">
          <button type="button" aria-pressed={vue === "TABLEAU"} onClick={() => setVue("TABLEAU")} className={`rounded-md px-3 ${vue === "TABLEAU" ? "bg-green-800 text-white" : "text-gray-700"}`}>Tableau</button>
          <button type="button" aria-pressed={vue === "AGENDA"} onClick={() => { quitterAnnulation(); setVue("AGENDA"); }} className={`rounded-md px-3 ${vue === "AGENDA" ? "bg-green-800 text-white" : "text-gray-700"}`}>Agenda</button>
        </div>
        {vue === "TABLEAU" && <>
        {!modeAnnulation && <button type="button" onClick={() => { setMessageGestion(""); setModeAnnulation(true); }} className="min-h-10 rounded-lg border px-3 text-sm font-semibold text-slate-800">Annuler des échéances</button>}
        <input value={recherche} onChange={(event) => {setCibleVide(false);setRecherche(event.target.value)}} placeholder="Recherche animal" aria-label="Rechercher un animal" className="min-h-10 min-w-48 flex-1 rounded-lg border px-3 text-sm" />

        <button type="button" onClick={() => setVaccinsMenuOuvert(true)} aria-haspopup="dialog" aria-expanded={vaccinsMenuOuvert} className="flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold text-gray-700">Vaccins affichés ({blocsDisponibles.length - vaccinsMasques}/{blocsDisponibles.length}) ▾</button>

        <button type="button" onClick={() => setColonnesMenuOuvert(true)} aria-haspopup="dialog" aria-expanded={colonnesMenuOuvert} className="flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold text-gray-700">Colonnes</button>

        <details className="relative">
          <summary className="flex min-h-10 cursor-pointer list-none items-center rounded-lg border px-3 text-sm font-semibold text-gray-700">Statuts ▾</summary>
          <div className="absolute right-0 z-40 mt-1 min-w-44 rounded-xl border bg-white p-2 shadow-xl">
            {([['faits', 'Faits'], ['aFaire', 'À faire / à prévoir'], ['enRetard', 'En retard']] as const).map(([valeur, label]) => <label key={valeur} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={statuts.has(valeur)} onChange={() => basculerDansSet(setStatuts, valeur)} className="h-4 w-4 accent-green-700" />{label}</label>)}
            <button type="button" onClick={() => setStatuts(new Set())} className="mt-1 text-xs font-semibold underline">Afficher tous les statuts</button>
          </div>
        </details>
        </>}

        <details className="relative">
          <summary className="flex min-h-10 cursor-pointer list-none items-center rounded-lg border px-3 text-sm font-semibold text-gray-700">Années affichées ▾</summary>
          <div className="absolute right-0 z-40 mt-1 max-h-72 min-w-44 overflow-y-auto rounded-xl border bg-white p-2 shadow-xl">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 border-b text-sm font-semibold"><input type="checkbox" checked={toutHistorique} onChange={() => setToutHistorique((actuel) => !actuel)} className="h-4 w-4 accent-green-700" />Tout l’historique</label>
            {anneesListe.map((annee) => <label key={annee} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" disabled={toutHistorique} checked={toutHistorique || anneesAffichees.has(annee)} onChange={() => basculerDansSet(setAnneesAffichees, annee)} className="h-4 w-4 accent-green-700" />{annee}</label>)}
            <p className="mt-1 text-[11px] text-gray-500">Affichage seulement : les rappels sont toujours calculés sur tout l’historique.</p>
          </div>
        </details>

        <details className="relative ml-auto">
          <summary className="flex min-h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border text-gray-700" aria-label="Options du tableau"><Settings size={18} /></summary>
          <div className="absolute right-0 z-50 mt-1 w-56 rounded-xl border bg-white p-1 text-sm shadow-xl">
            <Link href="/config/protocoles?returnTo=%2Fsanitaire%2Fvaccins" className="block min-h-10 rounded-lg px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50">Configurer les protocoles</Link>
            <Link href="/pharmacie" className="block min-h-10 rounded-lg px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50">Pharmacie</Link>
            <button type="button" onClick={() => window.print()} className="block min-h-10 w-full rounded-lg px-3 py-2 text-left font-semibold text-gray-700 hover:bg-gray-50">Imprimer cette vue</button>
          </div>
        </details>
      </div>

      {modeAnnulation && vue === "TABLEAU" && <div className="vaccin-print-hidden mx-3 mb-2 rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-950">
        <p>Choisis les échéances à annuler dans le tableau. Aucun vaccin ne sera enregistré.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="button" onClick={quitterAnnulation} className="min-h-10 rounded border bg-white px-2">Quitter la sélection</button>
          <button type="button" disabled={!echeancesLot.length} onClick={() => dialogueLot.current?.showModal()} className="min-h-10 rounded bg-red-800 px-2 font-semibold text-white disabled:opacity-40">Vérifier la sélection ({echeancesLot.length})</button>
        </div>
      </div>}
      <dialog ref={dialogueLot} className="vaccin-print-hidden fixed inset-0 m-auto max-h-[85dvh] w-[min(28rem,calc(100%-2rem))] overflow-auto rounded-xl border p-4 shadow-xl backdrop:bg-black/40" aria-labelledby="titre-annulation-lot">
        <h2 id="titre-annulation-lot" className="font-bold">Annuler les échéances sélectionnées</h2>
        <ul className="my-2 list-disc space-y-1 pl-5 text-sm">{echeancesLot.map((e) => <li key={cleAnnulation(e)}>{e.nutrav}{e.nom ? ` · ${e.nom}` : ""} · {e.medicamentNom} · {e.etapeLabel} · {afficherDate(e.dateMin)}</li>)}</ul>
        <p className="text-sm text-slate-600">Sur cet appareil seulement. Le carnet sanitaire ne change pas.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => dialogueLot.current?.close()} className="min-h-10 rounded border px-2">Revenir au tableau</button>
          <button type="button" disabled={!echeancesLot.length} onClick={() => {
            enregistrerAnnulation(echeancesLot, true);
            dialogueLot.current?.close();
            quitterAnnulation();
          }} className="min-h-10 rounded bg-red-800 px-2 font-semibold text-white">Confirmer l’annulation</button>
        </div>
      </dialog>
      {vue === "AGENDA" && <CalendrierVaccinal actions={actionsVisibles} lignes={lignes} blocs={blocs} anneesFiltre={anneesFiltre} onPreparer={preparerDepuisAgenda} />}
      <div className={vue === "TABLEAU" ? "" : "hidden"}>
      <p className="vaccin-print-hidden mx-3 mb-2 flex flex-wrap items-center gap-x-2 text-xs text-gray-600"><span className="font-semibold">{libelleAnimauxSelectionnes(animauxSelectionnes.size)}</span><span aria-hidden="true">·</span><button type="button" disabled={animauxSelectionnes.size === 0} onClick={() => setUniquementSelection((actuel) => !actuel)} className="min-h-9 px-1 font-semibold text-green-800 underline disabled:opacity-40">{actionsSelectionAnimaux(uniquementSelection).basculerVue}</button><span aria-hidden="true">·</span><button type="button" disabled={animauxSelectionnes.size === 0} onClick={() => { setAnimauxSelectionnes(new Set()); setUniquementSelection(false); }} className="min-h-9 px-1 font-semibold text-green-800 underline disabled:opacity-40">{actionsSelectionAnimaux(uniquementSelection).vider}</button></p>


      <div hidden={modeAnnulation} className="vaccin-print-hidden mx-3 mb-2 rounded-xl border border-green-200 bg-green-50 p-2 sm:p-3">
        <button type="button" onClick={() => setSaisieOuverte((actuel) => !actuel)} aria-expanded={saisieOuverte} className="flex min-h-9 w-full items-center justify-between text-left text-sm font-black text-green-950 sm:hidden"><span>💉 Saisie · {actes.length} vaccination(s) sélectionnée(s)</span><span aria-hidden="true">{saisieOuverte ? "▴" : "▾"}</span></button>
        <div className={`${saisieOuverte ? "block" : "hidden"} sm:block`}>
        <p className="mb-2 hidden text-sm font-black text-green-950 sm:block">Séance · {actes.length} vaccination(s) sélectionnée(s)</p>
        <div className="grid gap-2 sm:grid-cols-[10rem_minmax(12rem,1fr)_auto] sm:items-end">
          <label className="text-xs font-semibold text-green-950">Date<input type="date" value={dateSession} onChange={(event) => setDateSession(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border bg-white px-2 text-sm font-normal text-gray-900" /></label>
          <label className="text-xs font-semibold text-green-950">Exécutant<div className="mt-1 font-normal text-gray-900"><ExecutantSelect intervenants={intervenants} value={executant} onChange={setExecutant} onAdded={(intervenant) => setIntervenants((actuels) => [...actuels, intervenant])} /></div></label>
          <div className="sm:col-span-3"><button type="button" aria-expanded={ordonnancePanneauOuvert} onClick={() => setOrdonnancePanneauOuvert(true)} className="min-h-10 rounded-lg border border-green-700 bg-white px-3 text-sm font-semibold text-green-900">📄 Ordonnance {ordonnanceIdSession || ordonnanceNumeroSession ? "✓" : ordonnanceEnAttente ? "· à rattacher" : "▸"}</button></div>
          <div className="hidden">
            <fieldset className="min-w-40 flex-1 text-xs font-semibold text-green-950"><legend>Ordonnances du vaccin (plus ancienne d&apos;abord)</legend>
              {medicamentsSession.length !== 1 ? <p className="font-normal text-amber-800">Sélectionne un seul vaccin pour proposer les ordonnances correspondantes.</p> : ordonnancesSessionEligibles.length === 0 ? <p className="font-normal text-gray-600">Aucune ordonnance enregistrée pour ce vaccin.</p> : ordonnancesSessionEligibles.map((ordonnance) => <label key={ordonnance.id} className="mt-1 flex items-center gap-2 font-normal"><input type="radio" name="ordonnance-session" checked={ordonnanceIdSession === ordonnance.id} onChange={(event) => { setOrdonnancesSelectionnees(event.target.checked ? [ordonnance.id] : []); setOrdonnanceIdSession(event.target.checked ? ordonnance.id : ""); setOrdonnanceNumeroSession(""); setOrdonnanceEnAttente(false); }} />{ordonnance.numero || "Sans numéro"} · {new Date(ordonnance.date).toLocaleDateString("fr-FR")} · {ordonnance.veterinaireNom || "Vétérinaire non renseigné"}</label>)}

            </fieldset>
            <div className="w-full">
              <button type="button" onClick={() => { setNouvelleOrdo((actuelle) => ({ ...actuelle, medicamentNom: medicamentsSession[0] || actuelle.medicamentNom })); setAjoutOrdonnanceOuvert((valeur) => !valeur); }} className="rounded-lg border border-green-700 px-3 py-2 text-xs font-bold text-green-900">+ Ajouter une ordonnance</button>
              {ajoutOrdonnanceOuvert && <div className="mt-2 grid gap-2 rounded-lg border bg-green-50 p-3 sm:grid-cols-2">
                <label className="text-xs">Numéro<input className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.numero} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, numero: e.target.value }))} placeholder="0282171" /></label>
                <label className="text-xs">Date<input type="date" className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.date} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, date: e.target.value }))} /></label>
                <label className="text-xs">Vétérinaire<input className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.veterinaireNom} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, veterinaireNom: e.target.value }))} placeholder="Dr Pourcel" /></label>
                <label className="text-xs">Médicament<input className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.medicamentNom} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, medicamentNom: e.target.value }))} /></label>
                <button type="button" disabled={ajoutOrdoEnCours} onClick={() => void ajouterOrdonnanceSession()} className="rounded-lg bg-green-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Enregistrer et associer</button>
              </div>}
            </div>
            <label className="min-w-36 flex-1 text-xs font-semibold text-green-950">Ou numéro d&apos;ordonnance
              <input value={ordonnanceNumeroSession} onChange={(event) => { setOrdonnanceNumeroSession(event.target.value); if (event.target.value.trim()) { setOrdonnancesSelectionnees([]); setOrdonnanceIdSession(""); setOrdonnanceEnAttente(false); } }} placeholder="N° à saisir" className="mt-1 min-h-10 w-full rounded border px-2 font-normal" />
            </label>
            <label className="flex min-h-10 items-center gap-2 text-xs font-semibold text-green-950"><input type="checkbox" checked={ordonnanceEnAttente} onChange={(event) => { setOrdonnanceEnAttente(event.target.checked); if (event.target.checked) { setOrdonnanceNumeroSession(""); setOrdonnanceIdSession(""); } }} />À rattacher plus tard</label>
          </div>
          {groupesSession.length > 0 && <ul aria-label="Doses de la séance" className="space-y-1 text-xs text-green-950">
            {groupesSession.map((g) => {
              const a = administrationDefaut(g.actes[0].ligne.cellules[g.etape.id], g.etape);
              const nom = g.etape.medicamentNom || g.bloc.nom;
              return <li key={g.cle}>{nom} · {g.actes.length} animal(aux) · {administrationComplete(a) ? libelleVoieDose(a.voie, lireDose(a.dose), a.uniteDosage) : "Administration à renseigner"}</li>;
            })}
          </ul>}
          <button type="button" disabled={(actes.length === 0 && soinsEnAttente.length === 0) || enregistrement || repriseBloquee || (!!focusAccueil&&(!brouillonCharge||selectionHorsFocus))} onClick={enregistrerSelection} className="min-h-10 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-40">{enregistrement ? "Enregistrement…" : `Enregistrer la séance · ${actes.length} vaccin(s) + ${soinsEnAttente.length} soin(s)`}</button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2"><p className="mr-auto text-xs font-semibold text-green-950">{nombreAnimaux} animal(aux) · {actes.length} vaccination(s) sélectionnée(s)</p><button type="button" onClick={() => void ouvrirSoin()} className="min-h-8 rounded-lg border border-green-700 bg-white px-2 text-xs font-semibold text-green-900">+ Ajouter un soin / traitement</button>{soinMessage && <span className="text-xs font-semibold text-green-900">{soinMessage}</span>}{soinsEnAttente.length > 0 && <div className="flex flex-wrap items-center gap-2">{soinsEnAttente.map((soin, index) => <span key={index} className="rounded-lg bg-white px-2 py-1 text-xs font-semibold">{soin.traitements[0]?.medicamentNom} · {soin.animalIds.length} animaux {soinsEnregistres.has(index) ? "✓ enregistré" : <button type="button" disabled={enregistrement} onClick={() => { setSoinsEnAttente((actuels) => actuels.filter((_, i) => i !== index)); soinsTermines.current.clear(); setSoinsEnregistres(new Set()); }} aria-label={`Retirer le soin ${index + 1}`} className="ml-1 text-red-700 underline">Retirer</button>}</span>)}</div>}{actes.length > 0 && <button type="button" onClick={() => setActesSelectionnes(new Set())} className="min-h-8 rounded-lg border bg-white px-2 text-xs font-semibold">Vider la sélection</button>}</div>
        {erreur && !donneesManquantes && <p className="mt-2 text-sm font-semibold text-red-700">{erreur}</p>}
        </div>
      </div>

      <div className="vaccin-table-scroll overflow-auto border-t">
        <table className="w-full min-w-max border-collapse text-left text-sm">
          <thead className="text-[13px]">
            <tr className="vaccin-head-1">
              <th rowSpan={2} scope="col" className="animal-selection-column sticky left-0 top-0 z-50 border-r bg-gray-50 p-1 text-center" style={{ width: largeurSelection, minWidth: largeurSelection }}><input type="checkbox" aria-label="Sélectionner ou désélectionner les animaux visibles" checked={etatMaitre === "TOUS"} ref={(element) => { if (element) element.indeterminate = etatMaitre === "PARTIEL"; }} onChange={basculerAnimauxVisibles} className="h-5 w-5 accent-green-700" /></th>
              {enteteTriable("N°", "numero", "numero", "top-0 z-40 border-r bg-gray-50 p-1")}
              {!colonnesMasquees.has("nom") && <th rowSpan={2} scope="col" onContextMenu={(event) => ouvrirMenuColonne(event, "nom")} className="animal-fixed top-0 z-40 border-r bg-gray-50 p-1 font-bold" style={{ left: decalageColonne("nom"), width: largeurColonne.nom, minWidth: largeurColonne.nom }}>Nom</th>}
              {!colonnesMasquees.has("mere") && <th rowSpan={2} scope="col" onContextMenu={(event) => ouvrirMenuColonne(event, "mere")} className="animal-fixed top-0 z-40 border-r bg-gray-50 p-1 font-bold" style={{ left: decalageColonne("mere"), width: largeurColonne.mere, minWidth: largeurColonne.mere }}>Mère</th>}
              {enteteTriable("Âge", "age", "age", "top-0 z-40 border-r bg-gray-50 p-1")}
              {enteteTriable("Sexe", "sexe", "sexe", "top-0 z-40 border-r bg-gray-50 p-1")}
              {enteteTriable("Avant vêlage", "velage", "velage", "top-0 z-40 border-r bg-gray-50 p-1")}
              {blocsAffiches.map((bloc) => modeVaccin(bloc.cle) === "COMPACT"
                ? <th key={bloc.cle} scope="col" title={bloc.nom} className="sticky top-0 z-30 w-24 min-w-24 border-r border-b bg-green-50 p-1 text-center"><button type="button" onClick={() => changerModeVaccin(bloc.cle, "OUVERT")} aria-label={`Ouvrir ${bloc.nom} — ${bloc.protocoleId ? `${compteursVaccin[bloc.cle]?.total.aFaire ?? 0} à faire` : "sans protocole"}`} className="min-h-11 w-full rounded px-1 text-xs font-bold text-green-950"><span className="block break-words leading-tight">{bloc.nom}</span><span className="block text-[10px] leading-tight">{bloc.protocoleId ? `${compteursVaccin[bloc.cle]?.total.aFaire ?? 0} à faire` : "Historique"}</span></button></th>
                : <th key={bloc.cle} colSpan={bloc.sousColonnes.length} scope="colgroup" title={bloc.nom} className="sticky top-0 z-30 h-11 min-w-36 border-r border-b bg-gray-50 p-1 text-center font-bold text-gray-800"><span className="flex h-10 items-center justify-center gap-1"><span className="min-w-0 flex-1 leading-tight"><span className="block truncate">{bloc.nom}</span><span className="block text-[10px] font-semibold text-gray-700">{bloc.protocoleId && resumeVaccinFiltre ? null : bloc.protocoleId ? <>{(compteursVaccin[bloc.cle]?.total.aFaire ?? 0)-(compteursVaccin[bloc.cle]?.total.enRetard ?? 0)} prêts{(compteursVaccin[bloc.cle]?.total.enRetard ?? 0) > 0 && <span className="font-black text-red-800"> · {compteursVaccin[bloc.cle].total.enRetard} en retard</span>}{prochainsVaccin(bloc)>0&&<span className="text-amber-900"> · {prochainsVaccin(bloc)} bientôt</span>}</> : "Sans protocole"}</span></span><span className="vaccin-print-hidden inline-flex shrink-0 gap-0.5"><button type="button" onClick={() => changerModeVaccin(bloc.cle, "COMPACT")} aria-label={`Réduire ${bloc.nom}`} title={`Réduire ${bloc.nom}`} className="min-h-9 min-w-9 rounded border bg-white text-base">−</button><button type="button" onClick={() => changerModeVaccin(bloc.cle, "MASQUE")} aria-label={`Masquer ${bloc.nom}`} title={`Masquer ${bloc.nom}`} className="min-h-9 rounded border bg-white px-1 text-[10px]">Masquer</button></span></span></th>)}
            </tr>
            <tr className="vaccin-head-2">{blocsAffiches.flatMap((bloc) => modeVaccin(bloc.cle) === "COMPACT"
              ? [<th key={`${bloc.cle}-compact`} className="sticky top-11 z-30 w-24 min-w-24 border-r bg-green-50 p-1"><button type="button" onClick={() => changerModeVaccin(bloc.cle, "OUVERT")} aria-label={`Ouvrir ${bloc.nom}`} title={bloc.nom} className="min-h-10 w-full text-xs font-semibold text-green-800">Afficher +</button></th>]
              : bloc.sousColonnes.map((etape) => { const cleTri = `vaccin:${etape.id}` as const; return <th key={etape.id} scope="col" className="sticky top-11 z-30 min-w-24 border-r bg-gray-50 p-1 text-center font-medium text-gray-600"><button type="button" onClick={() => basculerTri(cleTri)} aria-label={`Trier par urgence : ${bloc.nom} ${etape.label || "Étape"}`} title="Trier par urgence vaccinale (priorités toujours en premier)" className="w-full font-semibold">{etape.protocoleId === null ? "Sans protocole" : etape.label || "Étape"}{indicateurTri(cleTri)}</button><span className="mt-0.5 block text-[9px] font-medium normal-case text-gray-500">{etape.propositionDose && etape.dose == null ? `${libelleVoieDose(etape.propositionDose.voie, etape.propositionDose.dose, etape.propositionDose.uniteDosage)} à confirmer` : libelleVoieDose(etape.voie, etape.dose, etape.uniteDosage)}</span>{etape.protocoleId && <span className="mt-0.5 block text-[10px] font-bold text-gray-800">{compteursVaccin[bloc.cle]?.etapes[etape.id]?.aFaire ?? 0} à faire</span>}</th>; }))}</tr>
          </thead>
          <tbody className="divide-y">{resultat.map((ligne) => <tr key={ligne.animalId}>
            <td className="animal-selection-column sticky left-0 z-30 border-r bg-white p-1 text-center"><input type="checkbox" checked={animauxSelectionnes.has(ligne.animalId)} onChange={() => basculerDansSet(setAnimauxSelectionnes, ligne.animalId)} aria-label={`Sélectionner l’animal ${ligne.nutrav}`} className="h-5 w-5 accent-green-700" /></td>
            <th scope="row" className="animal-fixed z-20 border-r bg-white p-1" style={{ left: decalageColonne("numero"), width: largeurColonne.numero, minWidth: largeurColonne.numero }}><Link href={`/troupeau/${ligne.nutrav}`} title={infosAuSurvol(ligne)} className="font-mono text-sm font-black text-green-800 underline">{ligne.nutrav}</Link>{(nonClassesParAnimal.get(ligne.animalId)?.length ?? 0) > 0 && <button type="button" onClick={() => setHistoriqueNonClasseAnimalId(ligne.animalId)} aria-label={`Voir ${nonClassesParAnimal.get(ligne.animalId)?.length} acte(s) vaccinaux non classés pour ${ligne.nutrav}`} className="vaccin-print-hidden mt-0.5 block min-h-8 w-full rounded border border-amber-700 bg-amber-50 text-[10px] font-bold text-amber-950">⚠ {nonClassesParAnimal.get(ligne.animalId)?.length}</button>}</th>
            {!colonnesMasquees.has("nom") && <td className="animal-fixed z-20 max-w-24 border-r bg-white p-1 text-xs text-gray-600" style={{ left: decalageColonne("nom"), width: largeurColonne.nom, minWidth: largeurColonne.nom }}><span className="block truncate">{ligne.nom || "—"}</span></td>}
            {!colonnesMasquees.has("mere") && <td className="animal-fixed z-20 border-r bg-white p-1 text-xs text-gray-700" style={{ left: decalageColonne("mere"), width: largeurColonne.mere, minWidth: largeurColonne.mere }} title={ligne.mereNom ? `${ligne.mereNutrav ?? ""} — ${ligne.mereNom}` : ligne.mereNutrav ?? undefined}>{ligne.mereNutrav ? (ligne.mereLiee ? <Link href={`/troupeau/${ligne.mereNutrav}`} className="font-mono font-bold text-green-800 underline">{ligne.mereNutrav}</Link> : <span className="font-mono font-semibold">{ligne.mereNutrav}</span>) : "—"}</td>}
            {!colonnesMasquees.has("age") && <td className="animal-fixed z-20 border-r bg-white p-1 font-medium whitespace-nowrap text-gray-700" style={{ left: decalageColonne("age"), width: largeurColonne.age, minWidth: largeurColonne.age }}>{formatAgeTerrain(ligne.danaisIso)}</td>}
            {!colonnesMasquees.has("sexe") && <td className="animal-fixed z-20 border-r bg-white p-1 text-center font-medium text-gray-700" style={{ left: decalageColonne("sexe"), width: largeurColonne.sexe, minWidth: largeurColonne.sexe }}><span className="inline-flex items-center justify-center gap-1">{ligne.sexe}{repereGenisse[ligne.categorie] && <span role="img" aria-label={repereGenisse[ligne.categorie].titre} title={repereGenisse[ligne.categorie].titre} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${repereGenisse[ligne.categorie].couleur}`} />}</span></td>}
            {!colonnesMasquees.has("velage") && <td className="animal-fixed z-20 border-r bg-white p-1 font-medium whitespace-nowrap text-gray-700" style={{ left: decalageColonne("velage"), width: largeurColonne.velage, minWidth: largeurColonne.velage }}>{ligne.dateVelagePrevueIso ? formatTempsAvantVelage(ligne.dateVelagePrevueIso) : "—"}</td>}
            {blocsAffiches.flatMap((bloc) => modeVaccin(bloc.cle) === "COMPACT"
              ? [<td key={`${bloc.cle}-compact`} className="w-24 min-w-24 border-r bg-white p-1 text-center"><button type="button" onClick={() => changerModeVaccin(bloc.cle, "OUVERT")} aria-label={`Ouvrir ${bloc.nom} pour ${ligne.nutrav}`} title={bloc.nom} className="min-h-11 w-full rounded-md bg-gray-50 px-1 text-xs font-semibold text-gray-700">{(() => { const cellules = bloc.sousColonnes.map((etape) => ligne.cellules[etape.id]).filter(Boolean); return alertesBloc(ligne,bloc).some(a=>a.motif!=="TRACE_MANQUANTE"&&a.motif!=="A_PREVOIR") ? "⚠ À vérifier" : cellules.some((cellule) => cellule.statut === "EN_RETARD") ? "En retard" : cellules.some((cellule) => cellule.statut === "A_FAIRE") ? "À faire" : cellules.some((cellule) => cellule.statut === "FAIT") ? "✓ Fait" : cellules.some((cellule) => cellule.statut === "BIENTOT" || cellule.statut === "PREVU") ? "À prévoir" : "—"; })()}</button></td>]
              : bloc.sousColonnes.map((etape) => <td key={etape.id} className="border-r p-1 align-top">{renduCellule(ligne.cellules[etape.id], ligne, etape)}</td>))}
          </tr>)}</tbody>
        </table>
        {resultat.length === 0 && <p className="p-3 text-sm text-gray-500">Aucun animal avec ces filtres.</p>}
      </div>
      {blocsAffiches.length === 0 && <p className="vaccin-print-hidden border-t p-3 text-sm text-gray-600">{blocs.length === 0 ? "Aucun vaccin configuré." : "Tous les vaccins sont masqués. Ouvre « Vaccins » pour les retrouver."}</p>}

      {menuColonne && <div ref={menuColonneRef} role="menu" aria-label="Options de colonne" className="fixed z-[70] w-56 rounded-lg border border-gray-200 bg-white p-1 text-sm shadow-xl" style={{ left: menuColonne.x, top: menuColonne.y }}>
        <button type="button" role="menuitem" onClick={() => masquerColonne(menuColonne.colonne)} className="block min-h-9 w-full rounded px-2 text-left font-medium text-gray-700 hover:bg-gray-50">Masquer cette colonne</button>
        {colonnesMasquees.size > 0 && <div className="mt-1 border-t pt-1"><p className="px-2 py-1 text-xs font-semibold text-gray-500">Réafficher une colonne</p>{colonnesMasquables.filter((colonne) => colonnesMasquees.has(colonne.id)).map((colonne) => <button key={colonne.id} type="button" role="menuitem" onClick={() => reafficherColonne(colonne.id)} className="block min-h-9 w-full rounded px-2 text-left text-gray-700 hover:bg-gray-50">{colonne.label}</button>)}<button type="button" role="menuitem" onClick={() => { setColonnesMasquees(new Set()); setMenuColonne(null); }} className="mt-1 block min-h-9 w-full rounded border-t px-2 text-left font-semibold text-gray-700 hover:bg-gray-50">Réafficher toutes les colonnes</button></div>}
      </div>}

      {colonnesMenuOuvert && <div className="vaccin-print-hidden fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label="Colonnes" onMouseDown={(event) => { if (event.target === event.currentTarget) setColonnesMenuOuvert(false); }}>
        <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-3 shadow-2xl">
          <h2 className="font-black text-gray-900">Colonnes animales</h2><p className="mt-1 text-xs text-gray-600">Le N° reste toujours visible.</p>
          <div className="mt-2">{colonnesMasquables.map((colonne) => <label key={colonne.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={!colonnesMasquees.has(colonne.id)} onChange={() => colonnesMasquees.has(colonne.id) ? reafficherColonne(colonne.id) : masquerColonne(colonne.id)} className="h-5 w-5 accent-green-700" />{colonne.label}</label>)}</div>
          <div className="mt-2 flex gap-2"><button type="button" onClick={() => setColonnesMasquees(new Set(colonnesMasquables.map((colonne) => colonne.id)))} className="min-h-11 flex-1 rounded-lg border px-2 text-sm font-semibold">N° seulement</button><button type="button" onClick={() => setColonnesMasquees(new Set())} className="min-h-11 flex-1 rounded-lg border px-2 text-sm font-semibold">Tout afficher</button></div>
          <button type="button" onClick={() => setColonnesMenuOuvert(false)} className="mt-3 min-h-11 w-full rounded-lg bg-green-800 font-bold text-white">Fermer</button>
        </div>
      </div>}

      {vaccinsMenuOuvert && <div className="vaccin-print-hidden fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label="Vaccins affichés" onMouseDown={(event) => { if (event.target === event.currentTarget) setVaccinsMenuOuvert(false); }}>
        <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="border-b p-3"><h2 className="font-black text-gray-900">Vaccins · {vaccinsMasques} masqué{vaccinsMasques > 1 ? "s" : ""}</h2><div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold"><button type="button" onClick={() => setVaccinModes(Object.fromEntries(blocsDisponibles.map((bloc) => [bloc.cle, "OUVERT" as const])))} className="min-h-9 underline">Tout afficher</button><button type="button" onClick={() => setVaccinModes(Object.fromEntries(blocsDisponibles.map((bloc) => [bloc.cle, "COMPACT" as const])))} className="min-h-9 underline">Tout réduire</button></div></div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">{blocsDisponibles.map((bloc) => <div key={bloc.cle} className="flex items-center gap-2 border-b px-2 py-2"><label className="flex min-h-11 flex-1 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-green-800" checked={modeVaccin(bloc.cle) !== "MASQUE"} onChange={(event) => changerModeVaccin(bloc.cle, event.target.checked ? "OUVERT" : "MASQUE")} />{bloc.nom}</label>{modeVaccin(bloc.cle) !== "MASQUE" && <button type="button" className="min-h-9 rounded border px-2 text-xs font-semibold" onClick={() => changerModeVaccin(bloc.cle, modeVaccin(bloc.cle) === "COMPACT" ? "OUVERT" : "COMPACT")}>{modeVaccin(bloc.cle) === "COMPACT" ? "Déplier" : "Réduire"}</button>}</div>)}</div>
          <div className="border-t p-3"><button type="button" onClick={() => setVaccinsMenuOuvert(false)} className="min-h-11 w-full rounded-lg bg-green-800 font-bold text-white">Fermer</button></div>
        </div>
      </div>}

      <p className="vaccin-print-hidden border-t px-3 py-2 text-xs text-gray-600">{resultat.length} animal(aux) · ✓ vert = acte réel · Gris = prévu / sans protocole · Jaune = bientôt · Orange = à faire · Rouge = en retard · Ambre = à rattacher.</p>
      </div>

      {donneesManquantes && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center" role="dialog" aria-modal="true" aria-label="Informations vaccinales manquantes"><div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
        <h2 className="text-lg font-black text-gray-900">Information nécessaire</h2><p className="mt-1 text-sm text-gray-600">Vérifie la voie et indique la dose réellement administrée.</p>
        <div className="mt-4 space-y-3">{groupesSession.filter((g) => !administrationComplete(administrationDefaut(g.actes[0].ligne.cellules[g.etape.id], g.etape))).map((groupe) => { const administration = ajustements[groupe.cle] ?? { voie: "", dose: "", uniteDosage: "" }; return <label key={groupe.cle} className="block text-sm font-semibold text-gray-800">{groupe.etape.medicamentNom || groupe.bloc.nom} — {groupe.etape.label || "Injection"}{!groupe.actes[0].ligne.cellules[groupe.etape.id]?.administrationSpecifique && groupe.etape.propositionDose && <span className="mt-1 block text-xs font-normal text-gray-600">Préconisation vérifiée en pharmacie{groupe.etape.propositionDose.contexte ? ` : ${groupe.etape.propositionDose.contexte}` : ""}. Confirme la dose réellement administrée.</span>}<input autoFocus value={administration.voie} onChange={(event) => setAjustements((actuels) => ({ ...actuels, [groupe.cle]: { ...administration, voie: event.target.value } }))} placeholder="Voie d’administration" className="mt-1 min-h-10 w-full rounded-lg border px-3 font-normal" /><span className="mt-2 grid grid-cols-2 gap-2"><input aria-label="Dose administrée" inputMode="decimal" value={administration.dose} onChange={e=>setAjustements(a=>({...a,[groupe.cle]:{...administration,dose:e.target.value}}))} placeholder="Dose administrée" className="min-w-0 border rounded px-2"/><DoseUnitSelect value={administration.uniteDosage} onChange={v=>setAjustements(a=>({...a,[groupe.cle]:{...administration,uniteDosage:v}}))}/></span></label>; })}</div>
        {erreur && <p className="mt-3 text-sm font-semibold text-red-700">{erreur}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" disabled={enregistrement} onClick={() => { setDonneesManquantes(false); setErreur(""); }} className="min-h-11 rounded-lg border font-semibold text-gray-700 disabled:opacity-50">Annuler</button><button type="button" disabled={enregistrement} onClick={() => void validerSession()} className="min-h-11 rounded-lg bg-green-800 font-bold text-white disabled:opacity-50">{enregistrement ? "Enregistrement…" : "Enregistrer"}</button></div>
      </div></div>}


      {lotCorrectionOuvert && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2" role="dialog" aria-modal="true" aria-label="Modifier les étapes en lot">
        <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Modifier plusieurs injections</h2><button type="button" onClick={() => setLotCorrectionOuvert(false)} disabled={lotEnCours} className="rounded border px-3 py-2">Fermer</button></div>
          <p className="text-sm text-gray-600">Sélectionne le vaccin, les injections réelles et leur nouvelle étape. Les dates, doses et médicaments ne changent pas.</p>
          <div className="my-3 grid gap-2 sm:grid-cols-2">
            <label className="text-sm font-semibold">Vaccin<select className="mt-1 w-full rounded border p-2" value={lotVaccinId} onChange={(e) => { setLotVaccinId(e.target.value); setLotEtapeId(""); setLotSelection(new Set()); }}>{<option value="">Choisir le vaccin</option>}{blocsCorrection.map((bloc) => <option key={bloc.cle} value={bloc.cle}>{bloc.nom}</option>)}</select></label>
            <label className="text-sm font-semibold">Nouvelle étape<select className="mt-1 w-full rounded border p-2" value={lotEtapeId} onChange={(e) => setLotEtapeId(e.target.value)}>{<option value="">Choisir une étape</option>}{blocCorrection?.sousColonnes.map((etape) => <option key={etape.id} value={etape.id}>{etape.label}</option>)}</select></label>
          </div>
          <p className="mb-2 text-sm font-semibold">{lotSelection.size} injection(s) sélectionnée(s) · {actesCorrection.length} acte(s) du vaccin</p>
          <div className="min-h-0 flex-1 overflow-y-auto rounded border">{actesCorrection.map((acte) =>
            <label key={acte.cle} className="flex items-center gap-3 border-b p-2 text-sm hover:bg-gray-50">
              <input type="checkbox" checked={lotSelection.has(acte.cle)} disabled={lotEnCours} onChange={(event) => setLotSelection((ancien) => { const suivant = new Set(ancien); if (event.target.checked) suivant.add(acte.cle); else suivant.delete(acte.cle); return suivant; })}/>
              <span className="w-20 font-bold">{acte.numero}</span><span className="min-w-0 flex-1">{acte.nomAnimal || "—"}</span><span>{afficherDate(acte.date)}</span><span className="text-gray-500">{blocCorrection?.sousColonnes.find((etape) => etape.id === acte.etapeProtocoleId)?.label || "Non classée / ancienne étape"}</span>
            </label>)}</div>
          {lotErreur && <p role="alert" className="mt-2 text-sm text-red-800">{lotErreur}</p>}
          {lotRapport && <p role="status" className="mt-2 text-sm text-green-800">{lotRapport}</p>}
          <button type="button" disabled={lotEnCours || !lotEtapeId || lotSelection.size === 0} onClick={() => void corrigerLot()} className="mt-3 min-h-11 rounded-lg bg-green-800 p-2 font-bold text-white disabled:opacity-40">{lotEnCours ? "Modification en cours…" : `Modifier ${lotSelection.size} injection(s)`}</button>
        </div></div>}
      {renduPanneauHistorique()}
      {renduPanneauNonClasses()}
      {ordonnancePanneauOuvert && <div className="vaccin-print-hidden fixed inset-0 z-[90] flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label="Ordonnance de la séance" onMouseDown={(event) => { if (event.target === event.currentTarget) setOrdonnancePanneauOuvert(false); }}><div className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-4 shadow-2xl"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-black text-green-950">Ordonnance de la séance</h2><button type="button" onClick={() => setOrdonnancePanneauOuvert(false)} className="min-h-10 rounded-lg border px-3 font-semibold">Fermer</button></div><p className="mb-3 text-xs text-gray-600">Seules les ordonnances compatibles avec la date et le vaccin peuvent être associées.</p><fieldset className="rounded-lg border p-3"><legend className="px-1 text-sm font-bold">Ordonnances disponibles</legend>{medicamentsSession.length !== 1 ? <p className="text-sm text-amber-800">Sélectionne un seul vaccin pour proposer les ordonnances correspondantes.</p> : ordonnancesSessionEligibles.length === 0 ? <p className="text-sm text-gray-600">Aucune ordonnance enregistrée pour ce vaccin.</p> : ordonnancesSessionEligibles.map((ordonnance) => <label key={ordonnance.id} className="flex min-h-11 items-center gap-2 border-b py-2 text-sm"><input type="radio" name="ordonnance-session-panneau" checked={ordonnanceIdSession === ordonnance.id} onChange={() => { setOrdonnancesSelectionnees([ordonnance.id]); setOrdonnanceIdSession(ordonnance.id); setOrdonnanceNumeroSession(""); setOrdonnanceEnAttente(false); }} />{ordonnance.numero || "Sans numéro"} · {new Date(ordonnance.date).toLocaleDateString("fr-FR")}</label>)}</fieldset><button type="button" onClick={() => { setNouvelleOrdo((actuelle) => ({ ...actuelle, medicamentNom: medicamentsSession[0] || actuelle.medicamentNom })); setAjoutOrdonnanceOuvert((valeur) => !valeur); }} className="mt-3 min-h-11 rounded-lg border border-green-700 px-3 text-left font-semibold text-green-900">+ Ajouter une ordonnance</button>{ajoutOrdonnanceOuvert && <div className="mt-2 grid gap-2 rounded-lg bg-green-50 p-3 text-sm"><label>Numéro<input className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.numero} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, numero: e.target.value }))}/></label><label>Date<input type="date" className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.date} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, date: e.target.value }))}/></label><label>Vétérinaire<input className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.veterinaireNom} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, veterinaireNom: e.target.value }))}/></label><label>Médicament<input className="mt-1 w-full rounded border p-2" value={nouvelleOrdo.medicamentNom} onChange={(e) => setNouvelleOrdo((o) => ({ ...o, medicamentNom: e.target.value }))}/></label><button type="button" disabled={ajoutOrdoEnCours} onClick={() => void ajouterOrdonnanceSession()} className="min-h-11 rounded-lg bg-green-800 font-bold text-white">Enregistrer et associer</button></div>}<label className="mt-3 text-sm font-semibold">Ou numéro d’ordonnance<input className="mt-1 min-h-10 w-full rounded-lg border p-2 font-normal" value={ordonnanceNumeroSession} onChange={(event) => { setOrdonnanceNumeroSession(event.target.value); if (event.target.value.trim()) { setOrdonnancesSelectionnees([]); setOrdonnanceIdSession(""); setOrdonnanceEnAttente(false); } }} /></label><label className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={ordonnanceEnAttente} onChange={(event) => { setOrdonnanceEnAttente(event.target.checked); if (event.target.checked) { setOrdonnanceNumeroSession(""); setOrdonnanceIdSession(""); } }} />À rattacher plus tard</label><button type="button" onClick={() => setOrdonnancePanneauOuvert(false)} className="mt-5 min-h-11 rounded-lg bg-green-800 font-bold text-white">Valider le choix</button></div></div>}
      {renduPanneauSoin()}
      <style jsx global>{`
        #tableau-vaccinal-impression .animal-fixed { position: sticky; }
        #tableau-vaccinal-impression .vaccin-table-scroll {
          max-height: max(24rem, calc(100vh - 17rem));
          scrollbar-width: auto;
          overscroll-behavior-inline: contain;
          -webkit-overflow-scrolling: touch;
          box-shadow: inset -10px 0 12px -14px rgba(0, 0, 0, 0.8);
        }
        @media (max-width: 640px) {
          #tableau-vaccinal-impression .animal-fixed:nth-child(n+4) { position: static; }
          #tableau-vaccinal-impression .vaccin-table-scroll { max-height: calc(100dvh - 12rem); }
        }
        @media print {
          @page { size: A4 landscape; margin: 8mm; }
          body * { visibility: hidden !important; }
          #tableau-vaccinal-impression, #tableau-vaccinal-impression * { visibility: visible !important; }
          #tableau-vaccinal-impression { position: absolute; inset: 0; width: 100%; box-shadow: none; }
          #tableau-vaccinal-impression .vaccin-print-hidden,
          #tableau-vaccinal-impression .animal-selection-column { display: none !important; }
          #tableau-vaccinal-impression table { width: 100%; font-size: 9pt; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          #tableau-vaccinal-impression thead { display: table-header-group; }
          #tableau-vaccinal-impression tr { break-inside: avoid; page-break-inside: avoid; }
          #tableau-vaccinal-impression .vaccin-table-scroll { max-height: none !important; overflow: visible !important; box-shadow: none; }
          #tableau-vaccinal-impression table { min-width: 100% !important; }
          #tableau-vaccinal-impression .sticky { position: static !important; }
        }
      `}</style>
    </section>
  );
}
