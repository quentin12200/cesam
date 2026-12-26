import AnimalDeathStatus, { formatAnimalDeathStatus } from "./AnimalDeathStatus";
import AnimalExitStatus from "./AnimalExitStatus";
import doveStyles from "./AnimalDove.module.css";
import Image from "next/image";
import { lireSortieAffichee } from "@/lib/animal-exit-display";
import { saleWeightQualities } from "@/lib/sale-weight-quality-data";
import { motifTraitementFrise } from "@/lib/treatment-journal-reason.mjs";
import { detailNaissanceFrise } from "@/lib/birth-timeline";
import EngraissementFiche from "./EngraissementFiche";
import { jourEngraissement, lireEngraissement } from "@/lib/animal-finishing.mjs";
import AnimalPostIt from "./AnimalPostIt";
import { animalPostItId, lireAnimalPostIt } from "@/lib/animal-post-it";
import { WeighingIcon } from "@/components/CesamActionIcons";
import { cleAnnulation } from "@/lib/vaccine-dismissal";
import { formatAgeTerrain } from "@/lib/animal-age";
import CalvingIcon from "@/components/CalvingIcon";
import MaternalPerformance from "./MaternalPerformance";
import MaternalCareer from "./MaternalCareer";
import RenewalCandidatePanel from "./RenewalCandidatePanel";
import { getHerdMaternalRows } from "@/lib/maternal-herd-data";
import { candidateOwnPerformance, isRenewalCandidate, renewalMotherLink } from "@/lib/renewal-decision";
import { getGestationProgress } from "@/lib/gestation-progress";
import { delaisInconnus } from "@/lib/withdrawal";
import { prisma } from "@/lib/prisma";
import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import { readGridProtocols, projectGridProtocols } from "@/lib/vaccine-grid-protocols";
import { construireGrilleVaccinale, extraireActionsPrevues } from "@/lib/vaccine-grid";
import type { StatutProtocoleVaccinal } from "@/lib/vaccine-planner";
import DescendantGrowthChart, { type GrowthPoint, type GrowthReference, type DeathMarker } from "./DescendantGrowthChartTerrain";
import {
  formatAge,
  formatDate,
  formatDateShort,
  getEtatGestation,
  getBadgeClass,
  getEtatLabel,
  isMheVendable,
  getCategorieLabel,
  getCategorieColor,
  getCategorie,
  VELAGE_IMMINENT_COLORS,
} from "@/lib/utils";
import Link from "next/link";
import BackButton from "./BackButton";
import AnimalJournal, { type JournalEntry } from "./AnimalJournal";
import { HEAT_CANCELLATION_TYPE, readHeatCancellation } from "@/lib/heat-cancellation.mjs";
import AnimalHealthOverview from "./AnimalHealthOverview";
import OuvrirHistoriquePesees from "./OuvrirHistoriquePesees";
import TerrainLieuVie from "./TerrainLieuVie";
import TerrainActions from "./TerrainActions";
import { CANCELLED_ECHO_PREFIX, isPlannedEchoAction, plannedEchoTerrainActions } from "@/lib/animal-planned-echo-actions";
import { opensPlannedMedication } from "@/lib/planned-action-medication";
import { animalTabHref, withReturnTo } from "@/lib/origin-navigation";
import { echoHistoryHref } from "@/lib/echo-history-navigation";
import { notFound, redirect } from "next/navigation";
import { eligibleForReproduction, type ReproductionEntryAge } from "@/lib/reproduction-entry";
import {
  LayoutList, RefreshCw, ChartNoAxesCombined, Dna,
  Euro,
  LogOut,
  Printer,
  GitBranch,
  Ellipsis,
  ChevronDown,
  BookOpen, Plus, ChevronRight,
} from "lucide-react";
import { differenceInDays, differenceInYears } from "date-fns";
import EditAnimalDrawer from "./EditAnimalDrawer";
import PeseeInlineForm from "./PeseeInlineForm";
import SevrageButton from "./SevrageButton";
import BouclageButton from "./BouclageButton";
import QuickActionsBar from "./QuickActionsBarTerrain";
import CategorieButton from "./CategorieButton";
import EchoStatusBadge from "./EchoStatusBadge";
import ReproductiveCycleTimeline, {
  type ReproductiveCycleTimelineProps,
} from "./ReproductiveCycleTimeline";
import ReproductiveCyclePreview, {
  type ReproductionPreviewRules,
} from "./ReproductiveCyclePreview";
import GroupeButton from "./GroupeButton";
import EvenementsSection from "./EvenementsSectionTerrain";
import DeleteHistoriqueButton from "./DeleteHistoriqueButton";
import ReproductionStatusEditor from "@/components/ReproductionStatusEditor";
import type { EtatGestation } from "@/lib/utils";
import { syncAutomaticEchoRequests } from "@/lib/echo-requests";
import { getCurrentCycleBreeding } from "@/lib/current-reproduction-cycle";
import {
  parseReproductionRules,
  type ReproductionUnit,
} from "@/lib/reproduction-rules";
import { getActiveHeat } from "@/lib/active-heat-action";
import ActiveHeatAction from "@/app/components/ActiveHeatAction";
import HeatReturnReminder from "@/app/components/HeatReturnReminder";
import { getHeatReturnReminder } from "@/lib/heat-return-monitoring";
import ChaleursHistory from "./ChaleursHistory";
import VelageActions from "./VelageActions";
import { resolveBiologicalMother, resolveParentWorkNumber } from "@/lib/animal-genealogy";
import { findAnimalsByExactNational, normalizeGenealogyNational } from "@/lib/animal-genealogy-data";
import { unifierActesVaccinaux } from "@/lib/vaccine-acts";
import { construireHistoriqueVaccinalSante } from "@/lib/vaccine-health-history";

interface PageProps {
  params: Promise<{ nutrav: string }>;
  searchParams: Promise<{ onglet?: string; soin?: string; pesee?: string; poids?: string; testRepro?: string; returnTo?: string; perf?: string; perfPeriode?: string }>;
}

async function getGroupes() {
  return prisma.groupe.findMany({ orderBy: { nom: "asc" } });
}

async function getExploitationDisplayConfig(): Promise<{
  affichageDelaiAttente: string;
  reproReposObjectifJours: number;
  heiferEntryAgeMonths: ReproductionEntryAge;
  tarissementVeauAgeMois: number;
  reproductionPreviewRules: ReproductionPreviewRules;
  heatReturnMonitoring: ReturnType<typeof parseReproductionRules>["heatReturnMonitoring"];
}> {
  const toDays = (value: number, unit: ReproductionUnit) =>
    unit === "WEEKS" ? value * 7 : unit === "MONTHS" ? value * 30 : value;
  const previewRules = (rawRules: string | null | undefined): ReproductionPreviewRules => {
    const rules = parseReproductionRules(rawRules);
    const phaseStart = (id: string, fallback: number) => {
      const phase = rules.phases.find((item) => item.id === id);
      return phase ? toDays(phase.startRule.offset, phase.startRule.unit) : fallback;
    };
    return {
      breedingStartDays: phaseStart("breeding_period", 61),
      reproductionDelayDays: phaseStart("reproduction_delay", 81),
      echoPreparationEnabled: rules.echoTiming.usePreparationPhase,
      echoPreparationDays: rules.echoTiming.listFromDays,
      echoDueDays: rules.echoTiming.dueFromDays,
      imminentCalvingDays: phaseStart("imminent_calving", 21),
    };
  };

  try {
    const config = await prisma.exploitationConfig.findUnique({ where: { id: "singleton" } });
    return {
      affichageDelaiAttente: config?.affichageDelaiAttente ?? "LES_DEUX",
      reproReposObjectifJours: config?.reproReposObjectifJours ?? 60,
      heiferEntryAgeMonths: parseReproductionRules(config?.reproductionRulesJson).heiferEntryAgeMonths,
      tarissementVeauAgeMois: config?.tarissementVeauAgeMois ?? 6,
      reproductionPreviewRules: previewRules(config?.reproductionRulesJson),
      heatReturnMonitoring: parseReproductionRules(config?.reproductionRulesJson).heatReturnMonitoring,
    };
  } catch {
    return {
      affichageDelaiAttente: "LES_DEUX",
      reproReposObjectifJours: 60,
      heiferEntryAgeMonths: 24,
      tarissementVeauAgeMois: 6,
      reproductionPreviewRules: previewRules(null),
      heatReturnMonitoring: parseReproductionRules(null).heatReturnMonitoring,
    };
  }
}

async function getAnimal(nutrav: string, onglet: string) {
  const sortieVeau = { select: { date: true, type: true } } as const;
  // La consultation sanitaire ne doit pas lancer de synchronisation reproductive en écriture.
  if (onglet !== "sante") await syncAutomaticEchoRequests();
  return prisma.animal.findUnique({
    where: { nutrav },
    include: {
      mere: { select: { id: true, nutrav: true, nobovi: true } },
      taureau: { select: { id: true, nupere: true, nopere: true, traper: true, present: true } },
      groupe: { select: { id: true, nom: true, couleur: true } },
      veaux: {
        select: { sevreFait: true, id: true, nutrav: true, nobovi: true, danais: true, sexbov: true, statut: true, sortie: sortieVeau },
        orderBy: { danais: "desc" },
      },
      vaccinations: {
        orderBy: { date: "asc" },
        include: {
          medicament: { select: { nom: true } },
          etapeProtocole: { select: { label: true } },
        },
      },
      evenements: { orderBy: { date: "desc" }, include: { symptomes: true, reponses: { include: { question: true } } } },
      traitements: {
        orderBy: { dateDebut: "desc" },
        ...(onglet === "sante" || onglet === "identite" ? {} : { take: 10 }),
        include: { medicament: { select: { delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } } },
      },
      pesees: { orderBy: { date: "asc" } },
      velagesVache: {
        orderBy: { date: "desc" },
        include: {
          veau: { select: { nutrav: true, nobovi: true, danais: true, sexbov: true, statut: true, sevreFait: true, sortie: sortieVeau, pereNomManuel: true, pereTravailManuel: true, taureau: { select: { nopere: true, nupere: true } } } },
          gestation: { select: { saillie: { select: { taureau: { select: { nopere: true, nupere: true } } } } } },
          veauxDetails: { include: { animal: { select: { nutrav: true, nobovi: true, danais: true, sexbov: true, statut: true, sevreFait: true, sortie: sortieVeau, pereNomManuel: true, pereTravailManuel: true, taureau: { select: { nopere: true, nupere: true } } } } } },
        },
      },
      velageVeau: {
        include: {
          vache: { select: { id: true, nutrav: true, nobovi: true } },
          gestation: { select: { saillie: { select: { taureau: { select: { nupere: true, nopere: true } } } } } },
        },
      },
      veauxVelage: {
        include: {
          velage: { include: {
            vache: { select: { id: true, nutrav: true, nobovi: true } },
            gestation: { select: { saillie: { select: { taureau: { select: { nupere: true, nopere: true } } } } } },
          } },
        },
      },
      saillies: {
        orderBy: { date: "desc" },
        include: { gestation: true, taureau: true },
      },
      chaleurs: { orderBy: { date: "desc" } },
      demandesEchographie: {
        where: { etat: "A_FAIRE" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      statutsProtocolesVaccinaux: { select: { protocoleId: true, statut: true, brancheInitialeId: true } },
      sortie: true,
    },
  });
}
function jourParis() {
  return new Date().toLocaleDateString("sv-SE", {timeZone:"Europe/Paris"});
}
function anciennetePoids(debut: string, fin: string, categorie: string) {
  const [a,m,j] = debut.split("-").map(Number);
  const [an,mois] = fin.split("-").map(Number);
  const jours = (Date.parse(fin)-Date.parse(debut))/86400000;
  if (jours < 0) return {texte:"Date à vérifier", couleur:"bg-slate-400"};
  const anniversaire = (n: number) => Date.UTC(a,m-1+n,Math.min(j,new Date(Date.UTC(a,m+n,0)).getUTCDate()));
  let total = (an-a)*12+mois-m;
  if (anniversaire(total)>Date.parse(fin)) total--;
  const reste = (Date.parse(fin)-anniversaire(total))/86400000;
  const ans = Math.floor(total/12);
  const texte = jours === 0 ? "Aujourd’hui" : [
    ans && (ans === 1 ? "1 an" : ans+" ans"),
    total%12 && total%12+" mois",
    !ans && reste && reste+" j"
  ].filter(Boolean).join(" ");
  const seuil = ["VEAU_M","VELLE","PRESELECTION_GENISSE"].includes(categorie) ? 30 : categorie.endsWith("_GENISSE") ? 60 : 90;
  return {texte, couleur: jours <= seuil ? "bg-emerald-600" : jours <= seuil*2 ? "bg-orange-500" : "bg-red-600"};
}
export default async function FicheVacheTerrain({ params, searchParams }: PageProps) {
  const { nutrav } = await params;
  const ficheTerrainEssai = true;
  const { onglet: demande = "identite", soin, pesee, poids, testRepro, returnTo, perf, perfPeriode } = await searchParams;
  const onglet = demande;
  const detail = ficheTerrainEssai && onglet === "identite" ? soin : undefined;
  const [animal, groupes, configAffichage] = await Promise.all([
    getAnimal(nutrav, onglet), getGroupes(), getExploitationDisplayConfig(),
  ]);

  if (!animal) notFound();
  const poidsLot = animal.sortie && ["ELEVAGE","BOUCHERIE"].includes(animal.sortie.type) ? (await saleWeightQualities(animal.sortie.date)).get(animal.id) : undefined;
  const sortieAffichee = lireSortieAffichee(animal, poidsLot);
  const reproEligible=eligibleForReproduction({sexbov:animal.sexbov,danais:animal.danais,referenceDate:animal.sortie?.date??null,hasReproductionHistory:animal.velagesVache.length>0||animal.saillies.length>0,manualEcho:animal.aEchographier||animal.demandesEchographie.some(r=>r.origine==="MANUELLE")},configAffichage.heiferEntryAgeMonths);
  if(onglet==="reproduction"&&!reproEligible)redirect(`/troupeau/${encodeURIComponent(animal.nutrav)}`);
  const statutSortie = sortieAffichee && <AnimalExitStatus sortie={sortieAffichee} naissance={animal.danais} femelle={animal.sexbov === "F"} />;
  const noteEpinglee = await prisma.noteTerrain.findUnique({ where: { id: animalPostItId(animal.id) }, select: { texte: true } });
  // Read-only, using existing animal, weighing and exit records.


  const growthAnimals = !ficheTerrainEssai && onglet === "identite" && animal.veaux.length > 0
    ? await prisma.animal.findMany({
        where: { mereId: { not: null }, OR: [{ sortie: { is: { type: { in: ["ELEVAGE", "BOUCHERIE", "ENGRAISSEMENT", "MORT"] } } } }, { estGenisse: true }, { categorie: { in: ["PRESELECTION_GENISSE", "GENISSE_VALIDEE", "PETITE_GENISSE", "MOYENNE_GENISSE", "GRANDE_GENISSE"] } }] },
        select: {
          id: true, mereId: true, nutrav: true, danais: true, sexbov: true, estGenisse: true, categorie: true,
          pesees: { select: { date: true, poids: true } },
          sortie: { select: { type: true, date: true, poids: true, poidsVifVente: true, poidsVif: true, modeVente: true, categorieSortie: true, causeMortalite: true } },
        },
      })
    : [];
  const monthAge = (birth: Date, date: Date) => (date.getTime() - birth.getTime()) / (86400000 * 30.4375);
  const growthPoints: GrowthPoint[] = [];
  const deathMarkers: DeathMarker[] = [];
  const growthBuckets = new Map<string, Map<string, { sum: number; count: number }>>();
  const growthWeightQualities = growthAnimals.length ? await saleWeightQualities() : new Map();
  for (const calf of growthAnimals) {
    const retained = calf.sexbov === "F" && (calf.estGenisse || ["PRESELECTION_GENISSE", "GENISSE_VALIDEE", "PETITE_GENISSE", "MOYENNE_GENISSE", "GRANDE_GENISSE"].includes(calf.categorie ?? ""));
    const sold = calf.sortie && ["ELEVAGE", "BOUCHERIE", "ENGRAISSEMENT"].includes(calf.sortie.type);
    const deceased = calf.sortie?.type === "MORT";
    if (deceased && calf.sortie && calf.mereId === animal.id) {
      const ageMonths = monthAge(calf.danais, calf.sortie.date);
      if (ageMonths >= 0 && ageMonths <= 13) deathMarkers.push({ id: calf.id, number: calf.nutrav, sex: calf.sexbov === "M" ? "M" : "F", ageMonths, cause: calf.sortie.causeMortalite });
    }
    if (!retained && !sold && !deceased) continue;
    // A retained heifer sold later stays in the retained group; never count her as a sold calf.
    const sex = calf.sexbov === "M" ? "M" : "F";
    const observations = calf.pesees.map((p) => ({ date: p.date, kg: p.poids, source: "Pesée" }));
    if (sold && calf.sortie && !growthWeightQualities.has(calf.id)) {
      const kg = calf.sortie.poidsVifVente ?? calf.sortie.poidsVif ?? (calf.sortie.modeVente !== "CARCASSE" && calf.sortie.type === "ELEVAGE" ? calf.sortie.poids : null);
      if (kg != null) observations.push({ date: calf.sortie.date, kg, source: "Poids vif de vente" });
    }
    for (const obs of observations) {
      const ageMonths = monthAge(calf.danais, obs.date);
      if (!Number.isFinite(obs.kg) || obs.kg <= 0 || ageMonths < 0 || ageMonths > 13) continue;
      if (calf.mereId === animal.id) growthPoints.push({ id: calf.id, number: calf.nutrav, sex, ageMonths, kg: obs.kg, retained, deceased, source: obs.source });
      const month = Math.min(13, Math.round(ageMonths));
      const key = `${deceased ? "deceased" : retained ? "retained" : "sold"}:${sex}:${month}`;
      const animalsInBucket = growthBuckets.get(key) ?? new Map<string, { sum: number; count: number }>();
      const current = animalsInBucket.get(calf.id) ?? { sum: 0, count: 0 };
      animalsInBucket.set(calf.id, { sum: current.sum + obs.kg, count: current.count + 1 });
      growthBuckets.set(key, animalsInBucket);
    }
  }
  const growthReference: GrowthReference[] = [...growthBuckets.entries()].map(([key, animalsInBucket]) => {
    const [group, sex, month] = key.split(":");
    const weights = [...animalsInBucket.values()].map((measure) => measure.sum / measure.count);
    return { group, sex, month: Number(month), kg: weights.reduce((total, kg) => total + kg, 0) / weights.length, count: weights.length };
  }).sort((a, b) => a.month - b.month);

  // Même vérité historique que /sanitaire/vaccins : un vaccin saisi comme simple Traitement
  // (médicament catégorie VACCIN) compte comme fait ici aussi. Voir lib/vaccine-acts.ts.
  const traitementsVaccinAnimal = await prisma.traitement.findMany({
    where: {
      animalId: animal.id, medicament: { categorie: "VACCIN" },
      ...(ficheTerrainEssai && onglet === "sante" ? { statut: { not: "ANNULE" } } : {}),
    },
    select: { id: true, dateDebut: true, medicamentNom: true, medicamentId: true, protocoleVaccinId: true, etapeProtocoleVaccinId: true, gestationId: true, voie: true, dose: true, uniteDosage: true, etapeProtocoleVaccin: { select: { label: true } } },
  });
  const actesVaccinaux = unifierActesVaccinaux(
    animal.vaccinations.map((vaccination) => ({
      ...vaccination,
      sourceId: vaccination.id,
      vaccin: vaccination.medicament?.nom ?? vaccination.vaccin,
      etapeLabel: vaccination.etapeProtocole?.label ?? null,
    })),
    traitementsVaccinAnimal.map((traitement) => ({
      ...traitement,
      etapeLabel: traitement.etapeProtocoleVaccin?.label ?? null,
    })),
  );
  const historiqueVaccinalSante = construireHistoriqueVaccinalSante(actesVaccinaux);
  const birthVelage = animal.velageVeau ?? animal.veauxVelage[0]?.velage ?? null;
  const fatherNational = animal.taureau?.nupere
    ?? birthVelage?.gestation?.saillie?.taureau?.nupere
    ?? birthVelage?.pereNunati
    ?? null;
  const ancestryAnimals = await findAnimalsByExactNational([
    animal.numeip,
    fatherNational,
  ]);
  const biologicalMother = resolveBiologicalMother({
    linkedMother: animal.mere,
    birthMother: birthVelage?.vache ?? null,
    historicalNumber: animal.numeip,
    historicalName: animal.nomeip,
  });
  const motherWorkNumber = resolveParentWorkNumber({
    linkedWorkNumber: biologicalMother.linked?.nutrav ?? null,
    historicalMatchedWorkNumber: ancestryAnimals.get(normalizeGenealogyNational(animal.numeip))?.nutrav ?? null,
    historicalNationalNumber: animal.numeip,
    manualWorkNumber: animal.mereTravailManuel,
  });
  const fatherWorkNumber = resolveParentWorkNumber({
    linkedWorkNumber: null,
    historicalMatchedWorkNumber:
      ancestryAnimals.get(normalizeGenealogyNational(fatherNational))?.nutrav ?? null,
    historicalNationalNumber: fatherNational,
    manualWorkNumber: animal.pereTravailManuel,
  });
  const fatherRecord = animal.taureau ?? birthVelage?.gestation?.saillie?.taureau ?? null;
  const fatherName = fatherRecord
    ? fatherRecord.nopere
    : birthVelage?.pereNom ?? animal.pereNomManuel;
  const motherName = biologicalMother.linked
    ? biologicalMother.linked.nobovi
    : animal.nomeip ?? animal.mereNomManuel;
  const lastCalving = animal.velagesVache[0]?.date ?? null;
  const currentBreeding = getCurrentCycleBreeding(animal.saillies, lastCalving);
  const activeEchoRequest = animal.demandesEchographie[0] ?? null;

  const etat: EtatGestation | null =
    reproEligible
      ? effectiveManualReproduction(animal.reproductionEtatManuel as EtatGestation | null, animal.reproductionEtatModifieAt, lastCalving) ?? getEtatGestation(
          currentBreeding?.date ?? null,
          currentBreeding?.gestation?.etat ?? null,
          currentBreeding?.gestation?.dateVelagePrevue ?? null,
          animal.velagesVache[0]?.date ?? null,
        false,
        configAffichage.reproReposObjectifJours
        )
      : null;

  // Pesées chronologiques + GMQ par période
  const pesees = animal.pesees; // already asc
  let gmqGlobal: number | null = null;
  if (pesees.length >= 2) {
    const first = pesees[0];
    const last = pesees[pesees.length - 1];
    const jours = differenceInDays(last.date, first.date);
    if (jours > 0) gmqGlobal = Math.round(((last.poids - first.poids) / jours) * 1000);
  }
  const gmqParPeriode = pesees.slice(1).map((pesee, i) => {
    const prev = pesees[i];
    const jours = differenceInDays(pesee.date, prev.date);
    if (jours <= 0) return { ...pesee, gmq: null };
    return { ...pesee, gmq: Math.round(((pesee.poids - prev.poids) / jours) * 1000) };
  });

  // IVV — velagesVache est en DESC, ivv[i] = diff entre velages[i] et velages[i+1]
  const ivvList = animal.velagesVache.slice(0, -1).map((v, i) => ({
    velageId: v.id,
    ivv: differenceInDays(v.date, animal.velagesVache[i + 1].date),
  }));
  const ivvMoyen = ivvList.length > 0
    ? Math.round(ivvList.reduce((s, x) => s + x.ivv, 0) / ivvList.length)
    : null;

  const mheStatus = isMheVendable(actesVaccinaux);
  const [protocolesDb, medicamentsVaccin] = animal.statut === "ACTIF" && (onglet === "identite" || onglet === "sante")
    ? await Promise.all([
      readGridProtocols(),
      prisma.medicament.findMany({
        where: { OR: [{ categorie: "VACCIN", actif: true }, { nom: { contains: "BULTAVO" } }, { nom: { contains: "FCO3" } }] },
        select: { id: true, nom: true, voie: true },
        orderBy: { nom: "asc" },
      }),
    ])
    : [[], []];
  const currentGestation = currentBreeding?.gestation;
  const confirmedGestation = currentGestation && ["VERT", "ROSE"].includes(currentGestation.etat) ? currentGestation : null;
  const vaccineGrid = construireGrilleVaccinale([{
    id: animal.id, nutrav: animal.nutrav, nom: animal.nobovi, sexe: animal.sexbov, danaisIso: animal.danais.toISOString(),
    categorie: getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie),
    nombreVelages: animal.velagesVache.length, groupeNom: animal.groupe?.nom ?? null,
    gestationId: confirmedGestation?.id ?? null, dateVelagePrevueIso: confirmedGestation?.dateVelagePrevue?.toISOString() ?? null,
    dateSaillieCouranteIso: confirmedGestation ? currentBreeding?.date?.toISOString() ?? null : null,
    statutsProtocoles: animal.statutsProtocolesVaccinaux.map(s => ({ ...s, statut: s.statut as StatutProtocoleVaccinal })),
    actes: actesVaccinaux,
  }], projectGridProtocols(protocolesDb), medicamentsVaccin.map(m => ({ medicamentId: m.id, nom: m.nom, voie: m.voie })));
  const vaccineActions = extraireActionsPrevues(vaccineGrid);
  const vaccineCells = vaccineGrid.blocs.flatMap((bloc) => bloc.sousColonnes.flatMap((etape) => {
    const cellule = vaccineGrid.lignes[0]?.cellules[etape.id];
    return etape.protocoleId && cellule ? [cellule] : [];
  }));
  const vaccinesDue = vaccineActions.some(a => a.statut === "A_FAIRE" || a.statut === "EN_RETARD");
  const vaccinesUncertain = vaccineCells.some(c => c.aValider || c.motifSansEcheance === "CALCUL_A_CONFIRMER" || c.motifSansEcheance === "ACQUIS_SANS_PREUVE");
  const vaccineAssessment = vaccinesDue ? "due" : vaccinesUncertain ? "review" : vaccineCells.some(c => c.statut !== "VIDE") ? "current" : "unknown";
  const vaccineStatus = {
    due: "Non à jour",
    review: "À vérifier",
    current: "À jour selon le planning",
    unknown: "Aucune échéance calculable",
  }[vaccineAssessment];
  const recentTreatments = animal.traitements.filter(t => t.dateDebut <= new Date() && t.statut !== "ANNULE").slice(0,3);

  const affichageDelaiAttente = configAffichage.affichageDelaiAttente;
  const testReproEnabled = animal.nutrav === "0000" && testRepro === "1";
  const reproductiveCycleProps = {
    status: etat,
    breedingDate: currentBreeding?.date ?? null,
    breedingType: currentBreeding?.type ?? null,
    dueDate: currentBreeding?.gestation?.dateVelagePrevue ?? null,
    echoDate: currentBreeding?.gestation?.dateEcho ?? null,
    echoResult: currentBreeding?.gestation?.resultatEcho ?? null,
    echoObservation: currentBreeding?.gestation?.observationEcho ?? currentBreeding?.gestation?.sousResultat ?? null,
    lastCalvingDate: animal.velagesVache[0]?.date ?? null,
    calfNumber: animal.velagesVache[0]?.veau?.nutrav ?? animal.velagesVache[0]?.veauxDetails[0]?.animal?.nutrav ?? animal.velagesVache[0]?.veauxDetails[0]?.nutrav ?? null,
    calfSex: animal.velagesVache[0]?.veau?.sexbov ?? animal.velagesVache[0]?.veauxDetails[0]?.animal?.sexbov ?? animal.velagesVache[0]?.veauxDetails[0]?.sexe ?? null,
    calfBirthDate: animal.velagesVache[0]?.veau?.danais ?? animal.velagesVache[0]?.veauxDetails[0]?.animal?.danais ?? animal.velagesVache[0]?.date ?? null,
    calfSevreDone: animal.velagesVache[0]?.veau?.sevreFait ?? animal.velagesVache[0]?.veauxDetails[0]?.animal?.sevreFait ?? false,
    breedingReference: currentBreeding?.taureau?.nopere ?? currentBreeding?.taureau?.nupere ?? null,
    statusModifiedAt: animal.reproductionEtatModifieAt ?? null,
    restObjectiveDays: configAffichage.reproReposObjectifJours,
    breedingStartDays: configAffichage.reproductionPreviewRules.breedingStartDays,
    reproductionDelayDays: configAffichage.reproductionPreviewRules.reproductionDelayDays,
    echoPreparationEnabled: configAffichage.reproductionPreviewRules.echoPreparationEnabled,
    echoPreparationDays: configAffichage.reproductionPreviewRules.echoPreparationDays,
    echoDueDays: configAffichage.reproductionPreviewRules.echoDueDays,
    imminentCalvingDays: configAffichage.reproductionPreviewRules.imminentCalvingDays,
    dryOffCalfAgeMonths: configAffichage.tarissementVeauAgeMois,
    dryOffDone: animal.tarieFaite,
    dryOffDate: animal.dateTarie ?? null,
  } satisfies ReproductiveCycleTimelineProps;

  const isFemelle = animal.sexbov === "F";
  const termeTerrain = reproductiveCycleProps.dueDate;
  const joursAvantTermeTerrain = ficheTerrainEssai && (etat === "VERT" || etat === "ROSE") && termeTerrain
    ? getGestationProgress(reproductiveCycleProps.breedingDate, termeTerrain)?.remainingDays ?? null
    : null;
  const termeDepasseTerrain = joursAvantTermeTerrain !== null && joursAvantTermeTerrain < 0;
  const statutTerrain = termeDepasseTerrain ? "Terme dépassé" : etat ? getEtatLabel(etat) : "-";

  const activeHeat = animal.statut === "ACTIF"
    ? getActiveHeat(animal.chaleurs, animal.saillies)
    : null;
  const heatReturnReminder = reproEligible && animal.statut === "ACTIF" && !testReproEnabled
    ? getHeatReturnReminder(
        animal.chaleurs,
        animal.saillies,
        lastCalving,
        configAffichage.heatReturnMonitoring,
        new Date(),
        etat === "VERT" || etat === "ROSE"
      )
    : null;
  const tabs = [
    { id: "identite", label: "Résumé" },
    ...(!ficheTerrainEssai ? [{ id: "sante", label: "Santé" }] : []),
    ...(reproEligible ? [{ id: "reproduction", label: "Repro" }] : []),
    ...(ficheTerrainEssai ? [{id:"performances", label:"Performances"}] : []),
  ];

  function tabHref(id: string) {
    return animalTabHref(animal!.nutrav, id, testReproEnabled, returnTo ?? null);
  }

  const vaccinKey = (v: (typeof historiqueVaccinalSante)[number]) => "vaccin-"+v.sourceType+"-"+(v.sourceId ?? (v.date.toISOString()+"-"+v.medicament));
  const soinHref = (key: string) => tabHref("identite") + "&soin=" + encodeURIComponent(key) + "#detail-soin";
  const registryHref = `/reproduction/registre?animal=${encodeURIComponent(animal.nutrav)}`;
  const pendingPlannedEvents = onglet === "identite" && animal.statut === "ACTIF"
    ? animal.evenements.filter(e => !e.resolu && isPlannedEchoAction(e)) : [];
  const plannedMedicines = pendingPlannedEvents.length
    ? await prisma.medicament.findMany({where:{actif:true},select:{id:true,nom:true}}) : [];
  const plannedMedicineEventIds = new Set(pendingPlannedEvents.filter(e=>opensPlannedMedication(e,plannedMedicines)).map(e=>e.id));
  const plannedCareHref = (id:string, anchor:string) => plannedMedicineEventIds.has(id)
    ? withReturnTo(`/sanitaire/traitement-planifie?actions=${encodeURIComponent(id)}`, tabHref("identite") + anchor) : soinHref("evt-" + id);
  const standaloneEchoes = onglet === "identite" && isFemelle
    ? await prisma.demandeEchographie.findMany({
      where: { animalId: animal.id, saillieId: null, etat: "REALISEE", clotureeAt: { not: null } },
      select: { id: true, clotureeAt: true, observation: true },
    })
    : [];
  const echoDays = new Set(animal.saillies.map((saillie) => saillie.gestation?.dateEcho?.toISOString().slice(0, 10)));
  const paragesRealises = ficheTerrainEssai && onglet==="identite"
    ? await prisma.parage.findMany({where:{animalId:animal.id,statut:"FAIT"},select:{id:true,dateFait:true,notes:true,evenementId:true}}) : [];
  const friseComplement: JournalEntry[] = [];
  const archivedHeatActions = onglet === "identite" ? await prisma.actionLog.findMany({
    where:{type:HEAT_CANCELLATION_TYPE,reverted:false,revertData:{contains:JSON.stringify(animal.id)}},
    select:{id:true,revertData:true},orderBy:{createdAt:"desc"},
  }) : [];
  const cancelledHeats = archivedHeatActions.flatMap(action=>{
    const heat=readHeatCancellation(action.revertData);
    return heat?.animalId === animal.id ? [{actionId:action.id,date:heat.date,notes:heat.notes}] : [];
  });
  const dateFrise = new Date();
  const categorieEngraissement = animal.categorie === "ENGRAISSEMENT";
  const tracesConduite = onglet === "identite" || (onglet === "performances" && categorieEngraissement)
    ? await prisma.actionLog.findMany({
      where: { reverted: false, OR: [
        { type: "CREATE_VELAGE", revertData: { contains: JSON.stringify(animal.nutrav) } },
        { type: "PATCH_ANIMAL", OR: [
          { revertData: { contains: JSON.stringify(animal.id) } },
          { revertData: { contains: JSON.stringify(animal.nutrav) } },
        ] },
      ] },
      select: { id: true, type: true, revertData: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    })
    : [];
  const engraissement = lireEngraissement(animal, tracesConduite.filter(trace => trace.type === "PATCH_ANIMAL"));
  const finEngraissement = animal.statut === "ACTIF"
    ? jourEngraissement(dateFrise)
    : animal.sortie ? jourEngraissement(animal.sortie.date) : null;
  const suiviEngraissement = categorieEngraissement && <EngraissementFiche
    key={`${animal.id}-${engraissement.debut?.jour ?? ""}-${engraissement.debut?.confirme ?? false}`}
    nutrav={animal.nutrav} debut={engraissement.debut} fin={finEngraissement}
    naissance={jourEngraissement(animal.danais)} sorti={animal.statut !== "ACTIF"}
    aujourdHui={jourEngraissement(dateFrise)}
  />;
  if (ficheTerrainEssai && onglet==="identite") {
    const repro = {href:tabHref("reproduction"), label:"Voir la reproduction"};
    friseComplement.push({id:"naissance",date:animal.danais.toISOString(),category:"repro",naissance:true,title:"Naissance",
      detail:detailNaissanceFrise([animal.velageVeau,...animal.veauxVelage.map(v=>v.velage)])});
    if (sortieAffichee?.date) {
      friseComplement.push({ id: (sortieAffichee.deces ? "deces-" : "sortie-") + sortieAffichee.id, date: sortieAffichee.date.toISOString(), category: sortieAffichee.deces ? "sante" : "sorties", title: sortieAffichee.titreFrise, detail: sortieAffichee.detail });
    }
    for (const chaleur of animal.chaleurs) {
      friseComplement.push({id:"chaleur-"+chaleur.id,date:chaleur.date.toISOString(),category:"repro",title:"Chaleur",detail:chaleur.notes ?? undefined,link:repro,heat:{id:chaleur.id,date:chaleur.date.toISOString(),notes:chaleur.notes}});
    }
    const periodes = new Map<string,Date>();
    const noterTarissement = (date:Date) => {
      if (!isNaN(date.getTime())) periodes.set(date.toLocaleDateString("sv-SE",{timeZone:"Europe/Paris"}),date);
    };
    if (animal.dateTarie) noterTarissement(animal.dateTarie);
    // Lors du vêlage, la date de tarissement du cycle précédent est conservée dans la sauvegarde de la mère.
    for (const trace of tracesConduite) {
      let etapes;
      try { etapes = JSON.parse(trace.revertData); } catch {continue;}
      if (!Array.isArray(etapes)) continue;
      if (trace.type==="CREATE_VELAGE" && !etapes.some(e=>e?.model==="velage" && e.op==="delete" && animal.velagesVache.some(v=>v.id===e.id))) continue;
      for (const e of etapes) {
        if (e?.model!=="animal" || e.op!=="update" || (e.where?.id!==animal.id && e.where?.nutrav!==animal.nutrav)) continue;
        if (trace.type==="CREATE_VELAGE" && e.data?.tarieFaite && typeof e.data.dateTarie==="string") noterTarissement(new Date(e.data.dateTarie));
      }
    }
    for (const decision of engraissement.decisions) {
      friseComplement.push({ id: "a-engraisser-" + decision.id, date: decision.jour + "T12:00:00.000Z",
        category: "repro", conduite: true, title: "Classée à engraisser", detail: decision.motif ? `Motif : ${decision.motif}` : undefined });
    }
    for (const debut of engraissement.historique) {
      friseComplement.push({ id: "engraissement-" + debut.id, date: debut.jour + "T12:00:00.000Z",
        category: "repro", conduite: true, title: "Début d’engraissement", detail: debut.motif ? `Motif : ${debut.motif}` : undefined });
    }
    for (const [jour,date] of periodes) friseComplement.push({id:"tarissement-"+jour,date:date.toISOString(),category:"repro",title:"Tarissement",link:repro});
    for (const parage of paragesRealises) {
      if (parage.dateFait) friseComplement.push({id:"parage-"+parage.id,date:parage.dateFait.toISOString(),category:"sante",title:"Parage",detail:parage.notes ?? undefined,link:{href:"/parage",label:"Voir les parages"}});
    }
    for (const evt of animal.evenements) {
      if (animal.traitements.some(t=>t.evenementId===evt.id) || paragesRealises.some(p=>p.dateFait && p.evenementId===evt.id)) continue;
      const cancelled = evt.type.startsWith(CANCELLED_ECHO_PREFIX);
      const title = cancelled ? evt.type : evt.symptomes.map(symptome=>symptome.libelle).join(" · ") || evt.type;
      friseComplement.push({id:"soin-"+evt.id,date:evt.date.toISOString(),category:"sante",title,detail:cancelled?"Annulé, non administré":[evt.temperature!=null ? evt.temperature+" °C" : null,evt.description].filter(Boolean).join(" · "),link:cancelled?undefined:{href:plannedCareHref(evt.id, "#titre-frise"),label:plannedMedicineEventIds.has(evt.id)?"Enregistrer un médicament":"Voir le soin"}});
    }
  }
  const journalEntries: JournalEntry[] = onglet === "identite" ? [
    ...friseComplement,
    ...animal.saillies.flatMap((saillie): JournalEntry[] => {
      const gestation = saillie.gestation;
      return [
        {
          id: `saillie-${saillie.id}`,
          date: saillie.date.toISOString(),
          category: "repro",
          title: saillie.type === "IA" ? "Insémination" : saillie.type === "NATURELLE" ? "Saillie naturelle" : saillie.type,
          detail: [saillie.taureau?.nopere ?? saillie.taureau?.nupere, saillie.estimation ? "Date estimée" : null].filter(Boolean).join(" · "),
          breedingId: saillie.id,
          link: { href: `${registryHref}&acte=${encodeURIComponent(saillie.id)}`, label: "Ouvrir cet acte dans le registre" },
        },
        ...(gestation?.dateEcho ? [{
          id: `echo-${gestation.id}`,
          date: gestation.dateEcho.toISOString(),
          category: "repro" as const,
          title: gestation.resultatEcho === "PLEINE" ? "Échographie · pleine" : gestation.resultatEcho === "VIDE" ? "Échographie · vide" : "Échographie",
          detail: gestation.observationEcho ?? undefined,
          link: { href: echoHistoryHref(gestation.dateEcho, animal.nutrav, tabHref("identite") + "#titre-frise"), label: "Voir le compte rendu du jour" },
        }] : []),
      ];
    }),
    ...standaloneEchoes.flatMap((echo): JournalEntry[] => {
      if (!echo.clotureeAt) return [];
      const date = echo.clotureeAt.toISOString();
      const day = date.slice(0, 10);
      if (echoDays.has(day)) return [];
      echoDays.add(day);
      return [{
        id: `echo-sans-saillie-${echo.id}`,
        date,
        category: "repro",
        title: "Échographie · vide",
        detail: echo.observation ?? undefined,
        link: { href: echoHistoryHref(echo.clotureeAt, animal.nutrav, tabHref("identite") + "#titre-frise"), label: "Voir le compte rendu du jour" },
      }];
    }),
    ...animal.velagesVache.map((velage, index): JournalEntry => {
      const calves = velage.veauxDetails.length
        ? velage.veauxDetails.map(v => ({
            key: v.id, calf: v.animal ?? (velage.veau?.nutrav === v.nutrav ? velage.veau : null),
            number: v.nutrav, name: v.nom, sex: v.sexe, stillborn: v.statut === "MORT_NE",
          }))
        : velage.veau ? [{
            key: velage.veau.nutrav, calf: velage.veau, number: null, name: null,
            sex: null, stillborn: ["MORT_NEE", "MORT_NE"].includes(velage.qualificatif),
          }] : [];
      return {
        id: `velage-${velage.id}`,
        ivv: ivvList[index]?.ivv,
        date: velage.date.toISOString(),
        category: "repro",
        title: "Vêlage",
        calves: calves.map(({key, calf, number, name, sex, stillborn}) => {
          const sexe = calf?.sexbov ?? sex;
          const deathStatus = !stillborn && calf?.sortie?.type === "MORT"
            ? formatAnimalDeathStatus({ date: calf.sortie.date, naissance: calf.danais, femelle: sexe === "F" })
            : undefined;
          const label = [calf?.nutrav ?? number, calf?.nobovi?.trim() || name?.trim()].filter(Boolean).join(" ");
          const father = calf?.taureau?.nopere?.trim() || calf?.taureau?.nupere?.trim()
            || calf?.pereNomManuel?.trim() || calf?.pereTravailManuel?.trim()
            || velage.pereNom?.trim() || velage.pereNunati?.trim()
            || velage.gestation?.saillie?.taureau?.nopere?.trim()
            || velage.gestation?.saillie?.taureau?.nupere?.trim();
          return {
            key,
            href: calf ? withReturnTo(`/troupeau/${encodeURIComponent(calf.nutrav)}`, tabHref("identite") + "#titre-frise") : undefined,
            label: label || "Veau sans numéro",
            deathStatus,
            details: [sexe === "M" || sexe === "F" ? sexe : null,
              stillborn ? "Mort-né" : !deathStatus && calf && calf.danais <= dateFrise ? formatAgeTerrain(calf.danais, dateFrise) : null,
              father ? `Père : ${father}` : null].filter(Boolean).join(" · "),
          };
        }),
        link: { href: `${tabHref("reproduction")}#velage-${velage.id}`, label: "Voir le vêlage" },
      };
    }),
    ...historiqueVaccinalSante.map((acte, index): JournalEntry => ({
      id: `vaccin-${acte.sourceType}-${acte.sourceId ?? index}`,
      date: acte.date.toISOString(),
      category: "sante",
      title: `Vaccin · ${acte.medicament}`,
      detail: acte.etape,
      link: { href: ficheTerrainEssai ? soinHref(vaccinKey(acte)) : tabHref("sante"), label: "Voir le vaccin" },
    })),
    ...animal.traitements.filter((t) => t.statut !== "ANNULE" && !traitementsVaccinAnimal.some((vaccin) => vaccin.id === t.id))
      .map((t): JournalEntry => ({
        id: `traitement-${t.id}`,
        date: t.dateDebut.toISOString(),
        category: "sante",
        title: `Traitement · ${t.medicamentNom}`,
        detail: motifTraitementFrise(t.motif, animal.evenements.find(e => e.id === t.evenementId)),
        link: { href: ficheTerrainEssai ? soinHref("trait-"+t.id) : `${tabHref("sante")}#traitement-${t.id}`, label: "Voir le traitement" },
      })),
    ...pesees.map((p): JournalEntry => ({
      id: `pesee-${p.id}`,
      date: p.date.toISOString(),
      category: "pesees",
      title: `Pesée · ${p.poids} kg`,
      link: p.weighingSessionId ? { href: withReturnTo(`/troupeau/pesee/sessions/${encodeURIComponent(p.weighingSessionId)}#pesee-${encodeURIComponent(p.id)}`,tabHref("identite")+"#titre-frise"), label: "Consulter la séance de pesée" } : { href: ficheTerrainEssai ? "#historique-pesees" : `${tabHref("identite")}#pesees`, label: "Voir les pesées" },
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)) : [];
  const journalAlerts = vaccineActions
    .filter((action) => action.statut === "EN_RETARD" || action.statut === "A_FAIRE")
    .sort((a, b) => a.dateMin.getTime() - b.dateMin.getTime())
    .map((action) => ({
      key: `${action.protocoleId}-${action.etapeId}-${action.dateMin.toISOString()}`,
      label: action.medicamentNom ?? action.etapeLabel,
      date: action.dateMax.toISOString(),
      late: action.statut === "EN_RETARD",
      href: `${tabHref("sante")}#vaccins-a-faire`,
    }));


  const retourSaisieTerrain = onglet === "sante" ? tabHref("sante") + "#vaccins-a-faire" : tabHref("identite") + "#actions-essentielles";
  const traitementTerrainHref = animal.statut === "ACTIF" ? withReturnTo(
    "/sanitaire/nouvel-evenement?" + new URLSearchParams({ animal: animal.nutrav }), retourSaisieTerrain,
  ) : null;
  // Le lien ouvre seulement le brouillon : la saisie n'est jamais validée au clic.
  const jourFiche = jourParis();
  const derniereMesure = pesees.at(-1);
  const aDesProduits = isFemelle && (animal.velagesVache.length > 0 || animal.veaux.length > 0);
  const bilanMaternelDisponible = isFemelle && (aDesProduits || ["VACHE","ENGRAISSEMENT","A_ENGRAISSER"].includes(getCategorie(animal.sexbov,animal.danais,animal.estGenisse,animal.categorie)));
  const renewalCategory=getCategorie(animal.sexbov,animal.danais,animal.estGenisse,animal.categorie);
  const showRenewal=onglet==="performances"&&!aDesProduits&&isRenewalCandidate({sexbov:animal.sexbov,statut:animal.statut,effectiveCategory:renewalCategory,hasCalving:animal.velagesVache.length>0});
  const renewalLink=renewalMotherLink(animal.mereId,[animal.velageVeau?.vache.id,...animal.veauxVelage.map(v=>v.velage.vache.id)]);
  const renewalMaternal=showRenewal&&renewalLink.id?(await getHerdMaternalRows("career")).find(m=>m.id===renewalLink.id)??null:null;
  const performancesPropres = ficheTerrainEssai && !aDesProduits && onglet === "performances"
    ? pesees.slice().reverse().map(mesure => {
        const jours = Math.floor(mesure.date.getTime()/86400000) - Math.floor(animal.danais.getTime()/86400000);
        return {...mesure, jours, pjv: jours > 0 ? Math.round(1000*mesure.poids/jours) : null};
      }).filter(m=>m.jours>=0 && m.poids>0) : [];
  const dateMesure = derniereMesure?.date.toLocaleDateString("sv-SE", {timeZone:"Europe/Paris"});
  const ageMesure = dateMesure ? anciennetePoids(dateMesure,jourFiche,getCategorie(animal.sexbov,animal.danais,animal.estGenisse,animal.categorie)) : null;
  const retard = termeDepasseTerrain && joursAvantTermeTerrain !== null ? Math.abs(joursAvantTermeTerrain) : 0;
  const [rappelsPesee, parageEnCours] = ficheTerrainEssai ? await Promise.all([
    prisma.noteTerrain.findMany({where:{traitee:false,id:{startsWith:"pesee-"+animal.nutrav+"-"}},select:{id:true,texte:true}}),
    prisma.parage.findFirst({where:{animalId:animal.id,statut:"A_VOIR"},select:{id:true}})
  ]) : [[],null] as const;
  const terrainActions = ficheTerrainEssai && onglet === "identite" && animal.statut === "ACTIF" ? [
    ...rappelsPesee.map(note => {
      const jour = note.id.slice(-10);
      return {key:note.id, noteId:note.id,label:"Pesée",detail:(jour < jourFiche ? "En retard · " : "Prévue le ")+jour.split("-").reverse().join("/"),
        date:new Date(jour+"T12:00:00Z"),priority:jour < jourFiche ? 0 : jour===jourFiche ? 1 : 2,
        href:tabHref("identite"), saisieHref:withReturnTo("/troupeau/pesee?animal="+encodeURIComponent(animal.nutrav), tabHref("identite")),decisionKey:null};
    }),
    ...plannedEchoTerrainActions(animal.evenements, jourFiche).map(action => ({
      ...action,
      href: plannedCareHref(action.eventId, "#actions-essentielles"),
      saisieHref: plannedMedicineEventIds.has(action.eventId) ? plannedCareHref(action.eventId, "#actions-essentielles") : null,
      decisionKey: null,
    })),
    ...(parageEnCours ? [{key:"parage-"+parageEnCours.id,label:"Parage",detail:"Voir la liste",date:null,priority:1,href:"/parage",saisieHref:null,decisionKey:null}] : []),
    ...vaccineActions.map((action) => {
      const late = action.statut === "EN_RETARD";
      const due = late || action.statut === "A_FAIRE";
      return {
        key: JSON.stringify(["vaccin", action.protocoleId, action.etapeId, action.dateMin]),
        label: "Vaccin · " + (action.medicamentNom || action.etapeLabel),
        detail: late ? (action.sansDateLimite ? "En retard depuis le " : "En retard · échéance du ") + formatDate(action.dateMax)
          : due ? (action.sansDateLimite ? "Prêt dès le " : "À faire au plus tard le ") + formatDate(action.dateMax)
          : "À partir du " + formatDate(action.dateMin),
        date: due ? action.dateMax : action.dateMin,
        priority: late ? 0 : due ? 1 : 2,
        href: "/sanitaire/vaccins",
        decisionKey: cleAnnulation({...action, dateMin: action.dateMin.toISOString(), dateMax: action.dateMax.toISOString(), dateVelageReference: action.dateVelageReference?.toISOString() ?? null}),
        saisieHref: null,
      };
    }),
    ...(activeEchoRequest ? [{
      key: "echo-" + activeEchoRequest.id,
      label: "Échographie",
      detail: "Demande en cours",
      date: null,
      priority: 1,
      href: tabHref("reproduction"),
      saisieHref: null,
      decisionKey: null,
    }] : []),
  ].sort((a, b) => a.priority - b.priority ||
    (a.date?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.date?.getTime() ?? Number.MAX_SAFE_INTEGER)) : [];

  const produitsTerrain = (() => {
    if (!ficheTerrainEssai || onglet !== "identite") return [];
    // Réunit les fiches liées à la mère et celles liées par un vêlage (y compris jumeaux).
    const fiches = new Map<string, Omit<(typeof animal.veaux)[number], "id">>(animal.veaux.map((veau) => [veau.nutrav, veau]));
    for (const velage of animal.velagesVache) {
      for (const veau of [velage.veau, ...velage.veauxDetails.map((detail) => detail.animal)]) {
        if (veau && !fiches.has(veau.nutrav)) {
          fiches.set(veau.nutrav, veau);
        }
      }
    }
    return [...fiches.values()].sort((a, b) => b.danais.getTime() - a.danais.getTime() || a.nutrav.localeCompare(b.nutrav));
  })();
  const dernierVelageFiche = animal.velagesVache[0];
  const veauxEssentiel = produitsTerrain.filter(veau =>
    dernierVelageFiche && (
      dernierVelageFiche.veau?.nutrav === veau.nutrav ||
      dernierVelageFiche.veauxDetails.some(detail => (detail.animal?.nutrav ?? detail.nutrav) === veau.nutrav) ||
      formatDate(veau.danais) === formatDate(dernierVelageFiche.date)
    )
  );
  const produitsEssentiel = animal.tarieFaite ? [] : veauxEssentiel.filter(veau=>veau.statut==="ACTIF" && !veau.sevreFait);
  const groupesProduitsTerrain = [
    { titre: "Présents", produits: produitsTerrain.filter((veau) => veau.statut === "ACTIF") },
    { titre: "Sortis", produits: produitsTerrain.filter((veau) => veau.statut !== "ACTIF") },
  ];

  const vaccinChoisi = detail?.startsWith("vaccin-") ? historiqueVaccinalSante.find(v=>vaccinKey(v)===detail) : undefined;
  const traitementChoisi = detail ? animal.traitements.find(t => detail === "trait-"+t.id ||
    (vaccinChoisi && vaccinChoisi.sourceType !== "VACCINATION" && String(vaccinChoisi.sourceId) === String(t.id))) : undefined;
  const actionEchoChoisie = detail?.startsWith("evt-") && animal.evenements.some(e =>
    detail === "evt-" + e.id && isPlannedEchoAction(e));
  const avecDetail = onglet === "sante" || !!detail;
  const evenementsSante = avecDetail ? animal.evenements.filter(e=>!detail || detail === "evt-"+e.id || traitementChoisi?.evenementId === e.id).map((e) => ({
    ...e,
    symptomes: e.symptomes.map((s) => ({ id: s.id, libelle: s.libelle, typeEvenementId: s.typeEvenementId })),
    reponses: e.reponses.map((r) => ({
      id: r.id,
      questionId: r.questionId,
      libelleEnregistre: r.libelleEnregistre,
      valeur: r.valeur,
      questionType: r.question?.type ?? "TEXTE",
    })),
    traitements: animal.traitements
      .filter((t) => t.evenementId === e.id)
      .map((t) => ({
        id: t.id,
        medicamentId: t.medicamentId,
        medicamentNom: t.medicamentNom,
        dateDebut: t.dateDebut.toISOString(),
        dureeJours: t.dureeJours,
        voie: t.voie,
        frequence: t.frequence,
        dose: t.dose,
        doseRecommandee: t.doseRecommandee,
        uniteDosage: t.uniteDosage,
        poidsUtilise: t.poidsUtilise,
        motif: t.motif,
        veterinaire: t.veterinaire,
        statut: t.statut,
        delaiAttenteViandeJ: delaisInconnus(t).viande ? null : t.delaiAttenteViandeJ ?? t.medicament?.delaiAttenteViandeJ ?? null,
        delaiAttenteLaitJ: delaisInconnus(t).lait ? null : t.delaiAttenteLaitJ ?? t.medicament?.delaiAttenteLaitJ ?? null,
        ordonnanceNumero: t.ordonnanceNumero,
        ordonnanceId: t.ordonnanceId,
        ordonnanceAAssocier: t.ordonnanceAAssocier,
      })),
  })) : [];
  const traitementsOrphelinsSante = avecDetail ? animal.traitements.filter(t=>!detail || traitementChoisi?.id === t.id)
    .filter((t) => !t.evenementId)
    .map((t) => ({
      id: t.id,
      medicamentId: t.medicamentId,
      medicamentNom: t.medicamentNom,
      dateDebut: t.dateDebut.toISOString(),
      dureeJours: t.dureeJours,
      voie: t.voie,
      frequence: t.frequence,
      dose: t.dose,
      doseRecommandee: t.doseRecommandee,
      uniteDosage: t.uniteDosage,
      poidsUtilise: t.poidsUtilise,
      motif: t.motif,
      veterinaire: t.veterinaire,
      statut: t.statut,
      delaiAttenteViandeJ: delaisInconnus(t).viande ? null : t.delaiAttenteViandeJ ?? t.medicament?.delaiAttenteViandeJ ?? null,
      delaiAttenteLaitJ: delaisInconnus(t).lait ? null : t.delaiAttenteLaitJ ?? t.medicament?.delaiAttenteLaitJ ?? null,
      ordonnanceNumero: t.ordonnanceNumero,
      ordonnanceId: t.ordonnanceId,
      ordonnanceAAssocier: t.ordonnanceAAssocier,
    })) : [];
  const soinsDetails = avecDetail ? <EvenementsSection
    animalId={animal.id} affichageDelaiAttente={affichageDelaiAttente}
    evenements={evenementsSante} traitementsOrphelins={traitementsOrphelinsSante} carnetCompact={ficheTerrainEssai}
    ouvrirEvenementId={actionEchoChoisie ? detail?.slice(4) : undefined}
  /> : null;
  function Liste({children}: {children:React.ReactNode}) {
    return ficheTerrainEssai ? <details open={pesee==="1" ? true : undefined} className="group/liste rounded-2xl bg-white px-3 shadow-sm sm:px-5 open:pb-3">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-emerald-950 [&::-webkit-details-marker]:hidden">
        <BookOpen size={16}/>Informations complémentaires<ChevronDown size={16} className="ml-auto group-open/liste:rotate-180"/>
      </summary>
      <OuvrirHistoriquePesees/>
      {children}
    </details> : <>{children}</>;
  }
  const outilsFiche = (
            <div className="ml-auto inline-flex items-center rounded-xl border border-gray-200 bg-gray-50 p-1 [&>button]:!m-0 [&>button]:!bg-transparent [&>button]:!shadow-none">
              <EditAnimalDrawer
                nutrav={animal.nutrav}
                nobovi={animal.nobovi}
                danais={animal.danais.toISOString()}
                statut={animal.statut}
                estGenisse={animal.estGenisse}
                sexbov={animal.sexbov}
                notes={animal.notes ?? null}
                boucleFaite={animal.boucleFaite}
                numeroNational={animal.numeroNational}
              />
              <Link
                href={`/troupeau/${animal.nutrav}/arbre`}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-white"
                aria-label="Arbre généalogique" title="Arbre généalogique"
              >
                <GitBranch size={18} />
              </Link>
              <Link
                href={`/troupeau/${animal.nutrav}/impression`}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-white"
                aria-label="Imprimer la fiche" title="Imprimer la fiche"
              >
                <Printer size={18} />
              </Link>
            </div>
  );
  const saisiesAnimal = (
            <QuickActionsBar
              animalId={animal.id}
              nutrav={animal.nutrav}
              isFemelle={reproEligible}
              isActif={animal.statut === "ACTIF"}
              saillieId={currentBreeding?.id ?? null}
              saillieDate={currentBreeding?.date.toISOString() ?? null}
              testReproEnabled={testReproEnabled}
              inlineActions={ficheTerrainEssai}
              terrain={ficheTerrainEssai ? {evenementVisible:false,velageVisible:false,jour:jourFiche,parageEnCours:Boolean(parageEnCours)} : undefined}
              className={ficheTerrainEssai ? "mt-2" : "p-0"}
            />
  );
  const postItFiche = (
    <AnimalPostIt key={animal.id} nutrav={animal.nutrav} initial={lireAnimalPostIt(noteEpinglee?.texte)} isFemelle={isFemelle} />
  );
  return (
    <div className={ficheTerrainEssai && onglet !== "sante" ? "mx-auto min-h-screen max-w-5xl bg-[#faf8f4]" : ficheTerrainEssai && onglet === "sante" ? "mx-auto min-h-screen max-w-6xl bg-gray-50" : "max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto min-h-screen bg-gray-50"}>
      {/* Header */}
      {ficheTerrainEssai ? (
        <header className={`relative isolate mx-2 mt-2 rounded-2xl p-3 text-white max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-2 max-md:gap-y-2 sm:mx-3 sm:p-5 ${sortieAffichee ? "bg-neutral-700" : "bg-[#005449]"}`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-2xl">
            <svg viewBox="0 0 1100 180" preserveAspectRatio="none" className="h-full w-full">
              <defs>
                <linearGradient id="val" x2="1" y2=".6"><stop stopColor={sortieAffichee ? "#505050" : "#0d7264"}/><stop offset="1" stopColor={sortieAffichee ? "#363636" : "#003e35"}/></linearGradient>
                <linearGradient id="prairie" x2="1" y2=".4"><stop stopColor={sortieAffichee ? "#505050" : "#135c50"}/><stop offset="1" stopColor={sortieAffichee ? "#707070" : "#54af8a"}/></linearGradient>
              </defs>
              <path fill="url(#val)" d="M0 0H1100V180H0Z"/>
              <path fill="url(#prairie)" d="M280 180C610 156 690 -60 1100 62V180Z"/>
              <path fill="url(#val)" opacity=".6" d="M325 180Q610 22 930 180Z"/>
              <path fill="url(#prairie)" d="M510 180C750 143 920 -5 1100 0V180Z"/>
              <path fill="url(#val)" d="M640 180Q870 69 1100 180Z"/>
            </svg>
          </div>
          <div className="max-md:contents md:grid md:grid-cols-[auto_minmax(0,1fr)_fit-content(45%)] md:items-center md:gap-4 md:pr-44">
            <BackButton className="justify-self-start rounded-full border border-white/80 p-1.5 text-white hover:bg-white/20 max-md:absolute max-md:left-3 max-md:top-3 max-md:z-10" />
            <h2 className="flex min-w-0 items-center gap-2 max-md:col-span-full max-md:min-h-16 max-md:pl-10 sm:gap-5">
              <svg viewBox="0 0 120 108" role="img" aria-label={animal.numeroNational || animal.nutrav} className="w-[clamp(50px,15vw,80px)] shrink-0 -rotate-6 drop-shadow-sm max-md:w-16 sm:w-28">
                <path fill="#edfa83" fillRule="evenodd" d="M45 15Q48 3 60 3T75 15Q78 29 106 35Q118 37 118 50V93Q118 105 106 105H14Q2 105 2 93V50Q2 37 14 35Q42 29 45 15ZM55 17a5 5 0 1 0 10 0a5 5 0 1 0-10 0"/>
                <g textAnchor="middle" fill="#062f29" fontWeight="800">
                  {animal.numeroNational && <text x="60" y="52" fontSize="15" textLength="87" lengthAdjust="spacingAndGlyphs">{(animal.numeroNational.endsWith(animal.nutrav) ? animal.numeroNational.slice(0,-animal.nutrav.length) : animal.numeroNational).replace(/^FR/,"FR ")}</text>}
                  <text x="60" y="94" fontSize="46" textLength="98" lengthAdjust="spacingAndGlyphs">{animal.nutrav}</text>
                </g>
              </svg>
              <span className="flex min-w-0 flex-col items-start gap-1">
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  {sortieAffichee && <span aria-hidden="true" className="pointer-events-none inline-flex shrink-0 items-center md:absolute md:right-5 md:top-4">
                    {sortieAffichee.deces ? <Image src="/colombe-memoire.svg" width={96} height={64} alt="" aria-hidden="true" unoptimized className={`h-8 w-12 object-contain md:h-16 md:w-24 ${doveStyles.dove}`} /> : <span className="-rotate-6 select-none rounded-md border-[2px] border-white/90 px-2 py-1 text-sm font-black leading-none tracking-[0.12em] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)] md:border-[3px] md:px-4 md:py-2 md:text-3xl md:tracking-[0.18em]">{sortieAffichee.label.toLocaleUpperCase("fr")}</span>}
                  </span>}
                  {animal.nobovi?.trim() && <span className="[overflow-wrap:anywhere] text-xl font-extrabold tracking-tight first-letter:uppercase sm:text-4xl">{animal.nobovi.trim().toLocaleLowerCase("fr")}</span>}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 text-xs font-medium sm:text-base">{animal.statut === "ACTIF" && !sortieAffichee ? <CategorieButton bandeau nutrav={animal.nutrav} sexbov={animal.sexbov} danais={animal.danais.toISOString()} estGenisse={animal.estGenisse} categorie={animal.categorie}/> : (sortieAffichee?.categorieLabel ?? getCategorieLabel(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie))}{!sortieAffichee && ` · ${formatAge(animal.danais)}`}</span>
                {statutSortie && <span className="hidden md:contents">{statutSortie}</span>}
                {!sortieAffichee && isFemelle && etat && (
                <Link href={tabHref("reproduction")} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs sm:text-sm font-semibold leading-5 hover:underline underline-offset-2 ${
                  retard > 0 ? "bg-red-900 text-white" :
                  etat === "ROUGE" ? "bg-rose-100 text-rose-900" :
                  etat === "VERT" ? "bg-emerald-100 text-emerald-950" :
                  etat === "JAUNE" ? "bg-yellow-100 text-yellow-950" :
                  etat === "ROSE" ? "bg-orange-100 text-orange-950" : "bg-slate-100 text-slate-800"
                }`}>
                  {retard > 0 ? `Terme dépassé de ${retard} ${retard === 1 ? "jour" : "jours"}` : statutTerrain}
                </Link>
              )}
              </span>
            </h2>
            {statutSortie && <div className="col-span-full min-w-0 md:hidden [&>span]:flex [&>span]:w-full [&>span]:bg-white/10 [&>span]:text-white">{statutSortie}</div>}
            <div className="min-w-0 max-md:col-start-1 max-md:has-[form]:col-span-full max-md:has-[form]:w-full">{postItFiche}</div>
          </div>
          <div className={`relative flex min-w-0 flex-wrap items-center justify-end gap-2 max-md:has-[details[open]]:col-span-full md:static ${!sortieAffichee && onglet !== "identite" && animal.demandesEchographie.length > 0 ? "max-md:col-span-full" : "max-md:col-start-2 max-md:has-[details[open]]:col-start-1"}`}>

            {animal.statut === "ACTIF" && <details className="group/saisie open:w-full">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-xl bg-[#edfa83] px-4 text-sm font-bold text-emerald-950 hover:bg-lime-100 md:absolute md:right-16 md:top-12 [&::-webkit-details-marker]:hidden"><Plus size={18} className="group-open/saisie:rotate-45"/>Saisir</summary>
              <div className="mt-2 rounded-xl bg-[#00443b] p-2">{saisiesAnimal}</div>
            </details>}
            <details className="open:w-full">
              <summary aria-label="Options de la fiche" title="Options de la fiche" className={`flex size-11 cursor-pointer list-none items-center justify-center rounded-full bg-emerald-950/30 hover:bg-emerald-950/60 md:absolute md:right-3 [&::-webkit-details-marker]:hidden ${sortieAffichee ? "md:top-auto md:bottom-3" : "md:top-12"}`}><Ellipsis size={26}/></summary>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 text-emerald-950">
                <span className="text-sm">N° national · {animal.numeroNational ?? "à compléter"}</span>
                {outilsFiche}
              </div>
            </details>
            {!sortieAffichee && onglet !== "identite" && animal.demandesEchographie.length > 0 && (
                <EchoStatusBadge
                  nutrav={animal.nutrav}
                  canCancel={activeEchoRequest?.origine === "MANUELLE"}
                  saillieId={currentBreeding?.id ?? null}
                  saillieDate={currentBreeding?.date.toISOString() ?? null}
                />
              )}

          </div>
        </header>
      ) : (
      <div className="px-3 pt-3">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_fit-content(36%)] items-start gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm max-lg:has-[form]:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_fit-content(30%)_auto]">
          <BackButton />
          <div className="min-w-0">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 rounded-lg bg-green-700 px-2.5 py-1 font-mono text-xl font-bold leading-tight text-white sm:text-2xl">
                {animal.nutrav}
              </span>
              <h2 className="min-w-0 break-words text-lg font-bold text-gray-900 sm:text-2xl">{animal.nobovi ?? "Sans nom"}</h2>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getCategorieColor(getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie))}`}>
                {sortieAffichee?.categorieLabel ?? getCategorieLabel(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie)}
              </span>
              {statutSortie || <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">{formatAge(animal.danais)}</span>}
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">{animal.sexbov === "F" ? "Femelle" : "Mâle"}</span>
              {!sortieAffichee && etat && <Link href={tabHref("reproduction")} title="Voir le suivi repro" className={`rounded-full px-2 py-0.5 text-xs font-bold hover:underline ${ficheTerrainEssai && termeDepasseTerrain ? "bg-red-100 text-red-800" : getBadgeClass(etat)}`}>{ficheTerrainEssai ? statutTerrain : getEtatLabel(etat)}</Link>}
              {!sortieAffichee && animal.demandesEchographie.length > 0 && (
                <EchoStatusBadge
                  nutrav={animal.nutrav}
                  canCancel={activeEchoRequest?.origine === "MANUELLE"}
                  saillieId={currentBreeding?.id ?? null}
                  saillieDate={currentBreeding?.date.toISOString() ?? null}
                />
              )}
            </div>
            <p className="mt-1.5 break-all font-mono text-sm text-gray-700">
              N° national : {animal.numeroNational ?? "à compléter"}
            </p>
          </div>
          <div className="min-w-0 self-center max-lg:has-[form]:col-span-full">{postItFiche}</div>
          <div className="col-span-full flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2 lg:col-span-1 lg:col-start-4 lg:row-start-1 lg:justify-end lg:border-0 lg:pt-0">
            {saisiesAnimal}
            {outilsFiche}
          </div>
        </div>
      </div>
      )}
      {/* Onglets */}
      <nav data-animal-tabs aria-label="Rubriques de la fiche" className="sticky top-[var(--cesam-shell-header-height,56px)] z-20 bg-[#faf8f4] px-2 py-2 sm:px-3 md:top-[var(--cesam-shell-header-height,112px)] print:static">
          <div className="flex gap-1 rounded-2xl border border-emerald-900/10 bg-white p-1 shadow-sm sm:gap-2">
            {tabs.map(tab => {
              const Icon = tab.id === "identite" ? LayoutList : tab.id === "reproduction" ? RefreshCw : tab.id === "performances" ? ChartNoAxesCombined : Plus;
              const active = onglet === tab.id;
              return <Link key={tab.id} href={tabHref(tab.id)} aria-current={active ? "page" : undefined}
                className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[clamp(11px,3.2vw,14px)] font-bold transition-colors sm:flex-row sm:gap-2 sm:text-base ${active ? "bg-[#005449] text-white shadow-sm" : "bg-[#eef5f1] text-emerald-950 hover:bg-emerald-100"}`}>
                <Icon size={20} aria-hidden="true" className={active ? "text-[#edfa83]" : "text-emerald-800"}/>
                {tab.label}
              </Link>;
            })}
          </div>
        </nav>

      {animal.sexbov === "F" && (
        <>
          {activeHeat && (
            <ActiveHeatAction
              animalId={animal.id}
              animalLabel={animal.nobovi ?? animal.nutrav}
              observedAt={activeHeat.date.toISOString()}
              variant="animal"
              simulationAware={testReproEnabled}
            />
          )}
          {heatReturnReminder && (
            <HeatReturnReminder
              animalId={animal.id}
              animalNumber={animal.nutrav}
              animalName={animal.nobovi}
              heatDate={heatReturnReminder.heat.date.toISOString()}
              day={heatReturnReminder.day}
              hasBreedingAfterHeat={heatReturnReminder.hasBreedingAfterHeat}
              variant="animal"
            />
          )}
        </>
      )}

      <div className="p-3 space-y-3">
        {onglet === "performances" && suiviEngraissement}
        {showRenewal && <RenewalCandidatePanel maternal={renewalMaternal} conflict={renewalLink.conflict} own={candidateOwnPerformance(animal.danais,animal.pesees)} category={renewalCategory} />}
        {onglet === "performances" && sortieAffichee?.poidsJourVieVente != null && <section className="rounded-2xl bg-white p-4 text-emerald-950 shadow-sm"><h2 className="text-sm font-bold">Poids par jour de vie à la vente</h2><p className="mt-1 text-2xl font-black tabular-nums">{sortieAffichee.poidsJourVieVente.toLocaleString("fr-FR")} <span className="text-sm">g/j</span></p><p className="text-xs text-slate-600">Poids vif de vente rapporté au nombre de jours de vie.</p></section>}
        {ficheTerrainEssai && onglet === "performances" && bilanMaternelDisponible && perf !== "bilan" && <Link href={tabHref("performances")+"&perf=bilan"} className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-[#005449] px-4 py-2 text-sm font-bold text-white">Nouveau bilan de carrière · ventes et reproduction <ChevronRight size={18}/></Link>}
        {ficheTerrainEssai && onglet === "performances" && (bilanMaternelDisponible && perf === "bilan" ? <MaternalCareer id={animal.id} nutrav={animal.nutrav} period={perfPeriode==="recent"?"recent":"career"}/> : aDesProduits ? <MaternalPerformance id={animal.id} /> :
          <section className="rounded-2xl bg-white p-4 text-sm text-slate-800 shadow-sm">
            <h2 className="text-lg font-bold text-emerald-950">Croissance individuelle</h2>
            <p className="mb-3 text-slate-600">Poids par jour de vie à chaque pesée</p>
            {performancesPropres.map(m=><div key={m.date.toISOString()} className="grid grid-cols-2 items-center gap-1 border-t py-3 tabular-nums">
              <strong>{formatDate(m.date)}</strong><strong className="text-right">{m.poids} kg</strong>
              <span>{formatAge(animal.danais,m.date)}</span>
              {m.pjv!==null && <b className="text-right text-emerald-800">{m.pjv.toLocaleString("fr-FR")} g/j</b>}
            </div>)}
            {!performancesPropres.length && <p>La première pesée apparaîtra ici.</p>}
            {animal.statut==="ACTIF" && <Link className="mt-3 inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-4 font-semibold text-white" href={withReturnTo("/troupeau/pesee?animal="+encodeURIComponent(animal.nutrav),tabHref("performances"))}>Peser</Link>}
          </section>)}
        {/* ─── ONGLET IDENTITÉ ─── */}
        {onglet === "identite" && (
          <>
            {ficheTerrainEssai && <div className={`grid [&_#actions-essentielles]:scroll-mt-64 gap-2 ${sortieAffichee ? "" : "sm:grid-cols-2"}`}>
              <section className="rounded-2xl bg-white px-4 py-3 shadow-sm text-emerald-950">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xl font-bold tracking-tight">{sortieAffichee ? "Bilan de vie" : "L’essentiel"}</h3>
                  {!sortieAffichee && animal.tarieFaite && <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold">Tarie{animal.dateTarie && " le " + formatDate(animal.dateTarie)}</span>}
                </div>
                {suiviEngraissement}
                {sortieAffichee?.poidsJourVieVente != null && <Link href={tabHref("performances")} className="mb-2 flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-xl bg-[#edf4ee] px-3 py-2"><span className="text-sm font-semibold">Poids par jour de vie à la vente</span><strong className="text-xl tabular-nums">{sortieAffichee.poidsJourVieVente.toLocaleString("fr-FR")} <span className="text-xs">g/j</span></strong></Link>}
                {sortieAffichee && aDesProduits && ivvMoyen != null && ivvMoyen > 0 && <Link href={tabHref("performances")} className="mb-2 flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl bg-[#edf4ee] px-3 py-2"><span className="text-sm font-semibold">IVV moyen</span><strong className="text-xl tabular-nums">{ivvMoyen} <span className="text-xs">j</span></strong></Link>}
                {!aDesProduits && <p className="text-sm">Naissance le {formatDate(animal.danais)}{animal.dateSevrage && " · Sevrage le " + formatDate(animal.dateSevrage)}</p>}
                {reproEligible && !sortieAffichee && <Link href={tabHref("reproduction")} className="block rounded-lg hover:underline">
                  {termeTerrain && joursAvantTermeTerrain !== null && <p className="text-lg font-bold">Terme le {formatDate(termeTerrain)}</p>}
                  {lastCalving && joursAvantTermeTerrain === null && <p className="text-base font-bold">Dernier vêlage le {formatDate(lastCalving)}</p>}
                  {currentBreeding?.date && joursAvantTermeTerrain !== null && <p className="text-sm">
                    {currentBreeding.type === "IA" ? "IA" : "Saillie"} du {formatDate(currentBreeding.date)}
                    {reproductiveCycleProps.breedingReference && ` · ${reproductiveCycleProps.breedingReference}`}
                  </p>}
                </Link>}
                {aDesProduits && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-emerald-900/10 pt-1 text-sm">
                  <details className="group/veaux min-w-0 open:w-full">
                    <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 font-semibold text-emerald-900 hover:underline [&::-webkit-details-marker]:hidden">
                      {animal.velagesVache.length} {animal.velagesVache.length===1 ? "vêlage" : "vêlages"}
                      <ChevronDown size={16} className="group-open/veaux:rotate-180"/>
                    </summary>
                    <div id="produits-fiche" className="scroll-mt-24 border-t border-slate-200 pb-1 pt-2">
                      {produitsTerrain.length > 0 ? (
                        <div className="space-y-2">
                          {groupesProduitsTerrain.filter(g=>g.produits.length).map(({ titre, produits }) => (
                            <div key={titre}>
                              <h5 className="text-xs font-semibold text-slate-600">{titre} ({produits.length})</h5>
                              {produits.length ? <ul className="divide-y divide-slate-200">
                                {produits.map((veau) => (
                                  <li key={veau.nutrav}>
                                    <Link
                                      href={withReturnTo("/troupeau/" + encodeURIComponent(veau.nutrav), tabHref("identite") + "#produits-fiche")}
                                      className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-0.5 py-1 text-sm font-medium text-green-800 hover:underline focus-visible:underline"
                                    >
                                      <span className="font-mono font-semibold">{veau.nutrav}</span>
                                      {veau.nobovi && <span className="min-w-0 break-words">{veau.nobovi}</span>}
                                      {veau.sortie?.type === "MORT" ? (
                                        <span className="ml-auto"><AnimalDeathStatus date={veau.sortie.date} naissance={veau.danais} femelle={veau.sexbov === "F"} /></span>
                                      ) : (
                                        <span className="ml-auto text-xs text-slate-600">{(veau.sexbov === "M" || veau.sexbov === "F") && `${veau.sexbov} · `}{veau.statut === "ACTIF" ? `${formatAgeTerrain(veau.danais)} · né le ${formatDate(veau.danais)}` : veau.sortie ? `${["ELEVAGE","BOUCHERIE"].includes(veau.sortie.type) ? (veau.sexbov === "F" ? "Vendue" : "Vendu") : (veau.sexbov === "F" ? "Sortie" : "Sorti")} le ${formatDate(veau.sortie.date)} à ${formatAgeTerrain(veau.danais, veau.sortie.date)}` : `${veau.sexbov === "F" ? "Sortie" : "Sorti"} · date non renseignée`}</span>
                                      )}
                                    </Link>
                                  </li>
                                ))}
                              </ul> : <p className="mt-1 text-sm text-slate-600">Aucun veau lié</p>}
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-sm text-slate-600">-</p>}
                    </div>
                    <Link href={tabHref("reproduction")+"#historique-velages"} className="block py-2 text-xs font-semibold underline">Historique des vêlages</Link>
                  </details>
                  {produitsEssentiel.map(veau => (
                    <Link key={veau.nutrav} href={withReturnTo("/troupeau/" + encodeURIComponent(veau.nutrav), tabHref("identite"))}
                      className="inline-flex group-open/veaux:hidden min-h-10 max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-white px-2.5 text-emerald-950 hover:bg-lime-100">
                      <strong>{veau.nutrav}</strong>
                      {veau.nobovi && <span className="break-all font-semibold">{veau.nobovi}</span>}
                      <span className="whitespace-nowrap text-xs font-medium text-slate-600">{(veau.sexbov === "M" || veau.sexbov === "F") && `${veau.sexbov} · `}{formatAgeTerrain(veau.danais)}</span>
                      <ChevronRight size={15} aria-hidden="true"/>
                    </Link>
                  ))}
                </div>}
                {!sortieAffichee && (dateMesure || animal.groupe?.nom) && <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
                  {derniereMesure && ageMesure && dateMesure &&
                    <a href="#historique-pesees" className="inline-flex min-h-10 items-center gap-2 hover:underline" title={"Pesée du "+dateMesure.split("-").reverse().join("/")}>
                      <span className={`size-2.5 rounded-full ${ageMesure.couleur}`} aria-hidden="true"/>
                      <strong className="text-slate-950">{derniereMesure.poids} kg</strong>
                      <time className="text-slate-700" dateTime={dateMesure}>· {ageMesure.texte}</time>
                      <ChevronRight size={14} aria-hidden="true"/>
                    </a>}
                  {animal.groupe?.nom && <span>{animal.groupe.nom}</span>}
                </div>}
              </section>
            {!sortieAffichee && <section aria-label="Échéances" className="rounded-2xl bg-[#e2e8ff] shadow-sm [&>div]:bg-transparent [&_li_a]:rounded-xl [&_li_a]:bg-white/70 [&_li_a]:px-3 [&_li_a_span]:no-underline [&_h4]:mb-2">
                <TerrainActions
                  echo={activeEchoRequest ? (
                <EchoStatusBadge
                  nutrav={animal.nutrav}
                  canCancel={activeEchoRequest?.origine === "MANUELLE"}
                  saillieId={currentBreeding?.id ?? null}
                  saillieDate={currentBreeding?.date.toISOString() ?? null}
                />
                  ) : null}
                  actions={terrainActions}
                  vaccinsARevoir={vaccinesUncertain}
                  vaccinsHref="/sanitaire/vaccins"
                  reproHref={tabHref("reproduction")}
                  traitementHref={traitementTerrainHref}
                />
            </section>}
            </div>}
            {detail && <section id="detail-soin" className="scroll-mt-32 rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold">{vaccinChoisi ? "Vaccin · "+vaccinChoisi.medicament : actionEchoChoisie ? "Action planifiée" : "Détail du soin"}</h3>
                <Link href={tabHref("identite")+(actionEchoChoisie ? "#actions-essentielles" : "#titre-frise")} className="p-2 text-sm font-semibold text-emerald-800">Fermer</Link>
              </div>
              {vaccinChoisi && <p>{formatDate(vaccinChoisi.date)} · {vaccinChoisi.etape}</p>}
              {(evenementsSante.length > 0 || traitementsOrphelinsSante.length > 0) ? soinsDetails : !vaccinChoisi && <p>Soin introuvable.</p>}
            </section>}
            <AnimalJournal dateReference={dateFrise.toISOString()} entries={journalEntries} alerts={ficheTerrainEssai ? [] : journalAlerts} registryHref={reproEligible ? registryHref : undefined} frise={ficheTerrainEssai} initialLimit={ficheTerrainEssai ? 5 : undefined} cancelledHeats={cancelledHeats} testReproEnabled={testReproEnabled} />
            <Liste>
            <div className={ficheTerrainEssai ? "border-t border-emerald-950/10 pt-3" : "bg-white rounded-xl shadow overflow-hidden"}>
              {ficheTerrainEssai ? <>
                <dl className="flex flex-wrap gap-y-3 rounded-xl bg-[#edf4ee] py-3 text-sm text-emerald-950 [&>div]:min-w-32 [&>div]:flex-1 [&>div]:px-3 [&_dt]:text-xs [&_dt]:text-emerald-900/75 [&_dd]:mt-0.5 [&_dd]:font-semibold">
                  <div><dt>Naissance</dt><dd>{formatDate(animal.danais)}</dd></div>
                  {(motherWorkNumber || motherName || biologicalMother.linked) && <div>
                    <dt>Mère</dt>
                    <dd>{biologicalMother.linked ? <Link className="inline-flex items-center gap-1 hover:underline" href={"/troupeau/"+encodeURIComponent(biologicalMother.linked.nutrav)}>
                      {[biologicalMother.linked.nutrav,motherName].filter(Boolean).join(" · ")}<ChevronRight size={14}/>
                    </Link> : [motherWorkNumber,motherName].filter(Boolean).join(" · ")}</dd>
                  </div>}
                  {(fatherWorkNumber || fatherName) && <div><dt>Père</dt><dd>{[fatherWorkNumber,fatherName].filter(Boolean).join(" · ")}</dd></div>}
                  {animal.groupe?.nom && <div><dt>Groupe</dt><dd>{animal.groupe.nom}</dd></div>}
                  <TerrainLieuVie key={animal.id} nutrav={animal.nutrav} animalId={animal.id} compact/>
                </dl>
              {birthVelage && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${birthVelage.qualificatif === "NORMAL" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                    Naissance · {birthVelage.qualificatif}
                  </span>
                  {formatDate(birthVelage.date) !== formatDate(animal.danais) && (
                    <span className="text-xs text-gray-500">Vêlage enregistré le {formatDate(birthVelage.date)}</span>
                  )}
                  <Link href={`/velage?modifier=${birthVelage.id}&returnTo=${encodeURIComponent(`/troupeau/${animal.nutrav}`)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-700 hover:underline">Voir le vêlage</Link>
                </div>
              )}
              </> : (
              <dl className="grid grid-cols-2">
                <div className="p-2.5 border-b border-r border-gray-100">
                  <dt className="text-[11px] font-medium text-gray-500 uppercase">Naissance</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-gray-800">{formatDate(animal.danais)}</dd>
                </div>
                <div className="min-w-0 p-2.5 border-b border-gray-100">
                  <dt className="text-[11px] font-medium text-gray-500 uppercase">Groupe</dt>
                  <dd className={`mt-0.5 break-words text-sm ${animal.groupe ? "font-semibold text-gray-800" : "font-normal text-gray-400"}`}>
                    {animal.groupe?.nom ?? "Aucun groupe"}
                  </dd>
                </div>
              </dl>
              )}
              {((!animal.boucleFaite && differenceInYears(new Date(), animal.danais) < 1 && animal.statut === "ACTIF") || animal.dateSevrage ||
                ((animal.estGenisse || animal.sexbov === "M") && differenceInDays(new Date(), animal.danais) >= 150 && differenceInYears(new Date(), animal.danais) < 1 && animal.statut === "ACTIF") ||
                (!ficheTerrainEssai && animal.sexbov === "F" && !animal.estGenisse && animal.tarieFaite)) && (
                <div className="border-t border-gray-100 bg-gray-50 px-3 py-2.5">
                  <div className="text-[11px] font-medium text-gray-500 uppercase mb-1.5">Suivi</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!animal.boucleFaite && differenceInYears(new Date(), animal.danais) < 1 && animal.statut === "ACTIF" && <BouclageButton nutrav={animal.nutrav} />}
                    {animal.dateSevrage && differenceInYears(new Date(), animal.danais) >= 1 && <span className="text-xs font-medium text-slate-700">Sevré à {formatAge(animal.danais, animal.dateSevrage)}</span>}
                    {(animal.estGenisse || animal.sexbov === "M") && differenceInDays(new Date(), animal.danais) >= 150 && differenceInYears(new Date(), animal.danais) < 1 && animal.statut === "ACTIF" && (
                      <SevrageButton
                        animalId={animal.id}
                        nutrav={animal.nutrav}
                        sevreFait={animal.sevreFait}
                        danais={animal.danais.toISOString()}
                        dateSevrage={animal.dateSevrage?.toISOString() ?? null}
                      />
                    )}
                    {!ficheTerrainEssai && animal.sexbov === "F" && !animal.estGenisse && animal.tarieFaite && (
                      <span className="text-xs font-medium text-amber-700 bg-amber-100 px-2 py-1 rounded-full">
                        Tarie{animal.dateTarie ? ` le ${formatDate(animal.dateTarie)}` : ""}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {animal.notes && (
                <div className="border-t border-gray-100 px-3 py-2.5">
                  <div className="text-[11px] font-medium text-gray-500 uppercase mb-1">Notes</div>
                  <p className="break-words text-sm text-gray-700 whitespace-pre-wrap">{animal.notes}</p>
                </div>
              )}

              {animal.statut === "ACTIF" && (
                <div className={ficheTerrainEssai ? "flex flex-wrap items-center gap-2 py-2 [&>button]:min-h-10 [&>button]:rounded-xl [&>button]:border-0 [&>button]:bg-emerald-50 [&>button]:px-3 [&>button]:font-semibold [&>button]:text-emerald-900 [&>button]:no-underline [&>button]:shadow-none" : "border-t border-gray-100 bg-gray-50 px-3 py-2 flex flex-wrap gap-2 [&_button]:min-h-11"}>
                  {!ficheTerrainEssai && <CategorieButton
                    nutrav={animal.nutrav}
                    sexbov={animal.sexbov}
                    danais={animal.danais.toISOString()}
                    estGenisse={animal.estGenisse}
                    categorie={animal.categorie}
                  />}
                  <GroupeButton
                    nutrav={animal.nutrav}
                    groupeId={animal.groupeId}
                    groupeNom={animal.groupe?.nom ?? null}
                    groupes={groupes}
                  />
                </div>
              )}
            </div>

            {!ficheTerrainEssai && (
            <details className="rounded-xl bg-white px-3 shadow">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold text-gray-900">Résumé sanitaire</summary>
              <div className="space-y-2 pb-2">
              {animal.statut === "ACTIF" && <p className={`text-sm font-semibold ${vaccinesDue ? "text-red-700" : vaccinesUncertain ? "text-amber-800" : "text-gray-700"}`}>Vaccination : {vaccineStatus}</p>}
              {recentTreatments.length ? recentTreatments.map(t => <p key={t.id} className="text-sm break-words">{formatDate(t.dateDebut)} · {t.medicamentNom} · {t.statut}</p>) : <p className="text-sm text-gray-600">Aucun traitement récent enregistré.</p>}
              <h4 className="text-sm font-semibold">Échéances vaccinales</h4>
              {vaccineActions.length ? [...vaccineActions].sort((a,b) => a.dateMin.getTime()-b.dateMin.getTime()).slice(0,3).map(a => <p key={`${a.protocoleId}-${a.etapeId}-${a.dateMin.toISOString()}`} className="text-sm break-words">{a.medicamentNom ?? a.etapeLabel} · {formatDate(a.dateMin)} · {a.statut.replaceAll("_", " ")}</p>) : <p className="text-sm text-gray-600">Aucune échéance vaccinale affichée.</p>}
              <Link href={tabHref("sante")} className="inline-flex min-h-11 items-center font-semibold text-green-800 underline">Voir le suivi sanitaire complet</Link>
              </div>
            </details>
            )}

            {ficheTerrainEssai ? (
              <div className="grid items-start gap-3 sm:grid-cols-2 [&>:only-child]:col-span-full">
                {(pesees.length > 0 || pesee==="1") && <section id="pesees" className="scroll-mt-44 rounded-xl border border-emerald-950/10 p-3">
                  <div id="historique-pesees" className="flex scroll-mt-44 flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-emerald-950">Pesées</h3>
                    {animal.statut==="ACTIF" && <Link className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#123d32] px-3 text-xs font-semibold text-white" href={withReturnTo("/troupeau/pesee?animal="+encodeURIComponent(animal.nutrav), tabHref("identite")+"#historique-pesees")}><WeighingIcon size={14}/>Peser</Link>}
                  </div>
                  {pesee==="1" && <div className="mt-2">
                <PeseeInlineForm nutrav={animal.nutrav} initialOpen={pesee === "1"} initialPoids={poids && /^\d+(?:[.,]\d+)?$/.test(poids) ? poids.replace(",", ".") : ""} />
                  </div>}
                  {gmqGlobal!==null && pesees.length>2 && <p className="mt-1 text-xs text-slate-600">GMQ moyen · {gmqGlobal} g/j</p>}
                  <ol className="max-h-64 divide-y divide-emerald-950/10 overflow-y-auto text-sm tabular-nums">
                    {pesees.slice().reverse().map((mesure,i)=>{
                      const gain=gmqParPeriode[gmqParPeriode.length-1-i]?.gmq;
                      return <li key={mesure.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                        <time className="text-slate-600" dateTime={mesure.date.toISOString()}>{formatDate(mesure.date)}</time>
                        {gain!=null && <span className="text-xs text-emerald-800">{gain>0?"+":""}{gain} g/j</span>}
                        <strong className="text-base text-emerald-950">{mesure.poids} kg</strong>
                      </li>;
                    })}
                  </ol>
                </section>}
              </div>
            ) : <>
            {/* Pesées — tous animaux, tous âges */}
            <div id="pesees" className="scroll-mt-24 bg-white rounded-xl shadow p-3">
              <h3 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                <WeighingIcon size={16} className="text-blue-600" />
                Pesées {pesees.length > 0 && `(${pesees.length})`}
              </h3>
              {pesees.length > 0 ? (
                <p className="text-sm text-gray-600">
                  Dernière : <strong className="text-base text-gray-900">{pesees[pesees.length - 1].poids} kg</strong>
                  {" · "}{formatDate(pesees[pesees.length - 1].date)}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">Aucune pesée enregistrée</p>
              )}
              <div className="mt-2 [&_button]:min-h-11">
                <PeseeInlineForm nutrav={animal.nutrav} initialOpen={pesee === "1"} initialPoids={poids && /^\d+(?:[.,]\d+)?$/.test(poids) ? poids.replace(",", ".") : ""} />
              </div>
              {pesees.length > 0 && (
                <details className="mt-2 border-t border-gray-100">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-gray-600">Voir l’historique des pesées ({pesees.length})</summary>
                  <div id="historique-pesees" className="scroll-mt-44"/>
                  {gmqGlobal !== null && (
                    <p className="mb-2 text-xs text-gray-500">GMQ global : <strong className="text-blue-700">{gmqGlobal} g/j</strong></p>
                  )}
                  <div className="divide-y divide-gray-100">
                    {[...gmqParPeriode].reverse().map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                        <span className="text-gray-500">{formatDate(p.date)}</span>
                        <div className="flex items-center gap-3">
                          {p.gmq !== null && (
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                              p.gmq >= 1500 ? "bg-green-100 text-green-700"
                              : p.gmq >= 1200 ? "bg-yellow-100 text-yellow-700"
                              : "bg-red-100 text-red-700"
                            }`}>
                              +{p.gmq} g/j
                            </span>
                          )}
                          <span className="font-bold text-gray-800">{p.poids} kg</span>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span className="text-gray-500">{formatDate(pesees[0].date)}</span>
                      <span className="font-bold text-gray-800">{pesees[0].poids} kg</span>
                    </div>
                  </div>
                </details>
              )}
            </div>

            {/* Parenté : une seule présentation des parents et de la naissance. */}
            <div className="bg-white rounded-xl shadow p-3">
              <h3 className="font-semibold text-gray-800 mb-1">Filiation &amp; vêlages</h3>
              {animal.velagesVache.length > 0 && <Link href={tabHref("reproduction")+"#historique-velages"} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-800 underline">Historique des vêlages ({animal.velagesVache.length})</Link>}
              <div className="space-y-1.5 text-sm">
                {/* Mère */}
                <div className="flex min-h-11 items-center justify-between gap-3">
                  <span className="text-gray-500">Mère</span>
                  {biologicalMother.linked ? (
                    <Link
                      href={`/troupeau/${biologicalMother.linked.nutrav}`}
                      className="flex min-h-11 min-w-0 items-center justify-end gap-1.5 text-green-700 font-medium hover:underline"
                    >
                      <span className="font-mono text-xs bg-green-100 px-1.5 py-0.5 rounded">
                        {biologicalMother.linked.nutrav}
                      </span>
                      {motherName && <span className="min-w-0 break-words">{motherName}</span>}
                    </Link>
                  ) : (
                    <span className="min-w-0 break-words text-right text-gray-700"><span className="font-mono">{motherWorkNumber ?? "—"}</span>{motherName && ` · ${motherName}`}</span>
                  )}
                </div>

                {/* Père */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500">Père</span>
                  <span className="min-w-0 break-words text-right font-medium text-gray-800"><span className="font-mono">{fatherWorkNumber ?? "—"}</span>{fatherName && ` · ${fatherName}`}</span>
                </div>
              </div>

              {birthVelage && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${birthVelage.qualificatif === "NORMAL" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                    Naissance · {birthVelage.qualificatif}
                  </span>
                  {formatDate(birthVelage.date) !== formatDate(animal.danais) && (
                    <span className="text-xs text-gray-500">Vêlage enregistré le {formatDate(birthVelage.date)}</span>
                  )}
                  <Link href={`/velage?modifier=${birthVelage.id}&returnTo=${encodeURIComponent(`/troupeau/${animal.nutrav}`)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-700 hover:underline">Voir le vêlage</Link>
                </div>
              )}
            </div>

              {(growthPoints.length > 0 || deathMarkers.length > 0) && <DescendantGrowthChart points={growthPoints} reference={growthReference} deaths={deathMarkers} />}

              {/* Veaux : sur la fiche test, voir Produits dans L’essentiel. */}
              {!ficheTerrainEssai && animal.veaux.length > 0 && (
                <details className="rounded-xl bg-white px-3 shadow">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-gray-700">
                    Descendance · {animal.veaux.length} {animal.veaux.length > 1 ? "veaux" : "veau"}
                  </summary>
                  <div className="space-y-1">
                    {animal.veaux.map((veau) => (
                      <Link
                        key={veau.id}
                        href={`/troupeau/${veau.nutrav}`}
                        className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-1.5 hover:bg-gray-50 rounded px-1"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded font-bold">
                            {veau.nutrav}
                          </span>
                          <span className="min-w-0 break-words text-sm text-gray-700">{veau.nobovi ?? "Sans nom"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500">{formatAge(veau.danais)}</span>
                          <span className="text-xs text-gray-400">{veau.sexbov === "M" ? "M" : "F"}</span>
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded-full ${
                              veau.statut === "ACTIF"
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {veau.statut === "ACTIF" ? "Présent" : "Sorti"}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </details>
              )}
            </>}
            </Liste>
          </>
        )}

        {/* ─── ONGLET SANTÉ ─── */}
        {onglet === "sante" && (
          <>
            <AnimalHealthOverview
              actions={vaccineActions.map(({ protocoleId, etapeId, etapeLabel, medicamentNom, statut, dateMin, dateMax }) => ({
                protocoleId, etapeId, etapeLabel, medicamentNom, statut, dateMin, dateMax,
              }))}
              history={historiqueVaccinalSante}
              active={animal.statut === "ACTIF"}
              uncertain={vaccinesUncertain}
              assessment={vaccineAssessment}
              careHref={withReturnTo(`/sanitaire/nouvel-evenement?animal=${encodeURIComponent(animal.nutrav)}`, tabHref("sante"))}
              mhe={mheStatus}
              careCount={animal.evenements.length + animal.traitements.filter((t) => !t.evenementId).length}
            >
              {soinsDetails}
            </AnimalHealthOverview>
          </>
        )}

        {/* ─── ONGLET REPRODUCTION ─── */}
        {onglet === "reproduction" && reproEligible && (
          <>
          <div className="pb-0">
            {testReproEnabled ? (
              <ReproductiveCyclePreview
                realProps={reproductiveCycleProps}
                rules={configAffichage.reproductionPreviewRules}
              />
            ) : (
              <ReproductiveCycleTimeline {...reproductiveCycleProps} />
            )}
          </div>

            {ficheTerrainEssai && etat && <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1 text-sm">
              <span className="font-medium">Corriger le statut reproductif</span>
              <ReproductionStatusEditor animalIds={[animal.id]} currentStatus={etat} previousStatus={animal.reproductionEtatPrecedent as EtatGestation | null} />
            </div>}
            {/* Saillies */}
            {animal.saillies.length > 0 && (
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-emerald-950">
                  <Dna size={22} aria-hidden="true"/>Saillies et inséminations ({animal.saillies.length})
                </h3>
                <div className="space-y-2">
                  {animal.saillies.map((saillie, index) => (
                    <div
                      key={saillie.id}
                      className={`rounded-lg border p-3 text-sm ${index === 0 ? "border-green-200 bg-green-50/50" : "border-gray-100"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">
                          {formatDate(saillie.date)}
                          {index === 0 && <span className="ml-2 text-xs font-medium text-green-800">La plus récente</span>}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {saillie.estimation && (
                            <span className="text-xs bg-violet-50 text-violet-700 px-2 py-0.5 rounded">
                              {saillie.type === "IA"
                                ? "IA probable estimée par échographie"
                                : "Saillie probable estimée par échographie"}
                            </span>
                          )}
                          <span className="text-xs bg-gray-100 px-2 py-0.5 rounded">
                            {saillie.type === "IA" ? "Insémination" : saillie.type === "NATURELLE" ? "Saillie naturelle" : saillie.type}
                          </span>
                        </div>
                      </div>
                      {saillie.taureau && (
                        <div className="text-xs text-gray-500 mt-1">
                          Taureau:{" "}
                          <span className="font-medium">
                            {saillie.taureau.nopere ?? saillie.taureau.nupere}
                          </span>
                          {saillie.taureau.present && (
                            <span className="ml-2 bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded text-xs font-semibold">
                              Présent
                            </span>
                          )}
                        </div>
                      )}
                      {saillie.gestation && (
                        <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full ${getBadgeClass(
                              saillie.gestation.etat as "VERT" | "JAUNE" | "ROUGE" | "ROSE" | "GRIS"
                            )}`}
                          >
                            {getEtatLabel(
                              saillie.gestation.etat as "VERT" | "JAUNE" | "ROUGE" | "ROSE" | "GRIS"
                            )}
                          </span>
                          {saillie.gestation.dateVelagePrevue && (
                            <span className="text-xs text-gray-500">
                              Vélage prévu: {formatDate(saillie.gestation.dateVelagePrevue)}
                            </span>
                          )}
                        </div>
                      )}
                      <DeleteHistoriqueButton
                        endpoint={`/api/saillies/${saillie.id}`}
                        label="🗑 Supprimer cette saillie"
                        confirmLabel="Supprimer saillie + gestation ?"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* État gestation courant */}
            {!ficheTerrainEssai && etat && (
              <div
                className={`rounded-xl shadow p-4 flex items-center gap-3 ${
                  etat === "VERT"
                    ? "bg-green-50 border border-green-200"
                    : etat === "ROSE"
                    ? `${VELAGE_IMMINENT_COLORS.surface} border ${VELAGE_IMMINENT_COLORS.border}`
                    : etat === "JAUNE"
                    ? "bg-yellow-50 border border-yellow-200"
                    : etat === "ROUGE"
                    ? "bg-red-50 border border-red-200"
                    : "bg-gray-50 border border-gray-200"
                }`}
              >
                <div className="flex items-center">
                  <span
                    className={`text-sm font-bold px-3 py-1.5 rounded-full ${getBadgeClass(etat)}`}
                  >
                    {getEtatLabel(etat)}
                  </span>
                  <ReproductionStatusEditor
                    animalIds={[animal.id]}
                    currentStatus={etat}
                    previousStatus={animal.reproductionEtatPrecedent as EtatGestation | null}
                  />
                </div>
                {currentBreeding?.gestation?.dateVelagePrevue && (
                  <div className="text-sm text-gray-700">
                    Vélage prévu:{" "}
                    <span className="font-semibold">
                      {formatDate(currentBreeding.gestation.dateVelagePrevue)}
                    </span>
                    <span className="text-xs text-gray-500 ml-1">
                      (J-
                      {differenceInDays(
                        currentBreeding.gestation.dateVelagePrevue,
                        new Date()
                      )}
                      )
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Chaleurs observées */}
            <ChaleursHistory
              initialChaleurs={animal.chaleurs.map((chaleur) => ({
                id: chaleur.id,
                date: chaleur.date.toISOString(),
                notes: chaleur.notes,
              }))}
              testReproEnabled={testReproEnabled}
            />

            {/* Historique vélages + IVV */}
            {animal.velagesVache.length > 0 && (
              <div id="historique-velages" className="scroll-mt-24 bg-white rounded-2xl shadow-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                    <CalvingIcon size={34} className="text-emerald-800" />
                    Historique des vêlages ({animal.velagesVache.length})
                  </h3>
                  {ivvMoyen && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-400">IVV moy.</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        ivvMoyen <= 365 ? "bg-green-100 text-green-700"
                        : ivvMoyen <= 400 ? "bg-orange-100 text-orange-700"
                        : "bg-red-100 text-red-700"
                      }`}>
                        {ivvMoyen} j {ivvMoyen <= 365 ? "✓" : ivvMoyen <= 400 ? "⚠" : "✗"}
                      </span>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {animal.velagesVache.map((velage, i) => {
                    const older = animal.velagesVache[i + 1];
                    const ivv = older ? differenceInDays(velage.date, older.date) : null;
                    const veauxAffiches = velage.veauxDetails.length > 0
                      ? velage.veauxDetails.map((veau) => ({
                          key: veau.id,
                          animal: veau.animal,
                          nutrav: veau.animal?.nutrav ?? veau.nutrav,
                          nom: veau.animal?.nobovi ?? veau.nom,
                          sexe: veau.animal?.sexbov ?? veau.sexe,
                          statut: veau.statut,
                        }))
                      : velage.veau
                        ? [{
                            key: `ancien-${velage.veau.nutrav}`,
                            animal: velage.veau,
                            nutrav: velage.veau.nutrav,
                            nom: velage.veau.nobovi,
                            sexe: velage.veau.sexbov,
                            statut: "VIVANT",
                          }]
                        : [];
                    const numeroterVeaux = veauxAffiches.length > 1;
                    return (
                      <div id={`velage-${velage.id}`} key={velage.id} className="scroll-mt-24 border border-gray-100 rounded-lg p-3 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{formatDate(velage.date)}</span>
                          <div className="flex items-center gap-1.5">
                            {ivv && (
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                                ivv <= 365 ? "bg-green-50 text-green-700"
                                : ivv <= 400 ? "bg-orange-50 text-orange-600"
                                : "bg-red-50 text-red-600"
                              }`}>
                                IVV {ivv}j
                              </span>
                            )}
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              velage.qualificatif === "NORMAL"
                                ? "bg-green-100 text-green-700"
                                : "bg-yellow-100 text-yellow-700"
                            }`}>
                              {velage.qualificatif === "INCONNU" ? "Conditions inconnues" : velage.qualificatif}
                            </span>
                          </div>
                        </div>
                        {veauxAffiches.length > 0 && (
                          <div className="mt-1.5 space-y-1">
                            {veauxAffiches.map((veau, index) => (
                              <div
                                key={veau.key}
                                className="flex flex-wrap items-center gap-2 text-sm text-gray-700"
                              >
                                {numeroterVeaux && <span>Veau {index + 1}:</span>}
                                {veau.statut === "MORT_NE" ? (
                                  <Link href={`/velage/veau/${veau.key}`} className="inline-flex min-h-11 items-center font-semibold text-gray-800 underline">Fiche mort-né · {veau.nutrav ?? veau.nom ?? "sans numéro"}</Link>
                                ) : veau.animal ? (
                                  <Link
                                    href={`/troupeau/${veau.animal.nutrav}`}
                                    className={numeroterVeaux
                                      ? "font-mono font-bold text-green-700 hover:underline"
                                      : "rounded bg-green-100 px-1.5 py-0.5 font-mono font-bold text-green-700 hover:underline"}
                                  >
                                    {veau.animal.nutrav}
                                  </Link>
                                ) : (
                                  <span className={numeroterVeaux ? "font-mono" : "font-mono font-bold"}>
                                    {veau.nutrav ?? veau.nom ?? "sans numéro"}
                                  </span>
                                )}
                                {veau.nom && (veau.animal || veau.nutrav) && (
                                  <span className="text-gray-700">{veau.nom}</span>
                                )}
                                <span className="text-gray-400">
                                  {veau.sexe === "M" ? "♂ Mâle" : veau.sexe === "F" ? "♀ Femelle" : "Sexe inconnu"}
                                </span>
                                <span className={numeroterVeaux
                                  ? veau.statut === "MORT_NE" ? "font-medium text-gray-700" : "text-green-700"
                                  : `rounded-full px-1.5 py-0.5 ${
                                      veau.statut === "MORT_NE"
                                        ? "bg-gray-100 font-medium text-gray-700"
                                        : "bg-green-100 text-green-700"
                                    }`}>
                                  {veau.statut === "MORT_NE" ? "Mort-né" : veau.statut === "INCONNU" ? "Statut de naissance inconnu" : "Vivant"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {velage.pereNom && (
                          <div className="text-xs text-gray-500 mt-1">Père: {velage.pereNom}</div>
                        )}
                        {velage.capteur && <div className="text-xs text-gray-500 mt-1">Capteur utilisé : {velage.capteur}</div>}
                        {velage.notes?.trim() && (
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">
                            <span className="font-medium">Précisions : </span>{velage.notes}
                          </p>
                        )}
                        <div className="mt-3 flex justify-end">
                          <VelageActions
                            velageId={velage.id}
                            returnTo={`/troupeau/${animal.nutrav}?onglet=reproduction`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sortie */}
            {animal.sortie ? (
              <div className="bg-white rounded-xl shadow p-4">
                <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <LogOut size={16} className="text-gray-500" />
                  Sortie
                </h3>
                <div className="text-sm space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Date</span>
                    <span>{formatDate(animal.sortie.date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Type</span>
                    <span className="font-medium">
                      {animal.sortie.type === "MORT" && "Mort"}
                      {animal.sortie.type === "ELEVAGE" && "Vente vif"}
                      {animal.sortie.type === "BOUCHERIE" && "Boucherie"}
                      {animal.sortie.type === "ENGRAISSEMENT" && "Engraissement"}
                    </span>
                  </div>
                  {animal.sortie.acheteur && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Acheteur</span>
                      <span>{animal.sortie.acheteur}</span>
                    </div>
                  )}
                  {animal.sortie.poids && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Poids</span>
                      <span>{animal.sortie.poids} kg</span>
                    </div>
                  )}
                  {animal.sortie.prixKilo && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Prix / kg</span>
                      <span>{animal.sortie.prixKilo.toFixed(2)} €</span>
                    </div>
                  )}
                  {(animal.sortie.prixDefinitifHT ?? animal.sortie.prixPrevuHT) && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Prix total</span>
                      <span className="font-bold text-green-700">
                        {(animal.sortie.prixDefinitifHT ?? animal.sortie.prixPrevuHT)!.toLocaleString(
                          "fr-FR",
                          { style: "currency", currency: "EUR" }
                        )}
                        {!animal.sortie.prixDefinitifHT && (
                          <span className="text-xs text-gray-400 font-normal ml-1">(estimé)</span>
                        )}
                      </span>
                    </div>
                  )}
                </div>
                <Link
                  href="/finances"
                  className="mt-3 flex items-center gap-1.5 text-xs text-green-700 font-medium hover:underline"
                >
                  <Euro size={12} />
                  Voir dans Finances
                </Link>
              </div>
            ) : animal.statut === "ACTIF" ? (
              <Link
                href={`/finances?nouvelle=1&animal=${animal.id}`}
                className="flex items-center justify-center gap-2 w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-sm text-gray-500 hover:border-gray-400 hover:text-gray-700 transition-colors"
              >
                <LogOut size={16} />
                Enregistrer une sortie
              </Link>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}