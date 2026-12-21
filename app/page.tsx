import { ECHO_ACTION_CATEGORY } from "@/lib/echo-session-extras";
import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import BackButton from "@/app/components/BackButton";
export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { differenceInDays, addDays } from "date-fns";
import {
  getEtatGestation,
  getVaccinsManquants,
  VELAGE_IMMINENT_COLORS,
  type EtatGestation,
} from "@/lib/utils";
import Link from "next/link";
import CowIcon from "@/components/CowIcon";
import Collapsible from "@/app/components/Collapsible";
import ChecklistSection, {
  type ChecklistItem,
} from "@/app/components/ChecklistSection";
import AccueilQuickActions from "@/app/components/AccueilQuickActions";
import HomeActiveWeighingNews from "@/app/components/HomeActiveWeighingNews";
import { obtenirLotBouclesActif } from "@/lib/lot-boucles";
import { syncAutomaticEchoRequests } from "@/lib/echo-requests";
import AccueilBonjour from "@/app/components/AccueilBonjour";
import { JourneeCarte, JourneeSection } from "@/app/components/JourneeBlocs";
import NotesTerrain from "@/app/components/NotesTerrain";
import PrintSectionButton from "@/app/components/PrintSectionButton";
import AutoPrint from "@/app/components/AutoPrint";
import ActiveHeatAction from "@/app/components/ActiveHeatAction";
import { getActiveHeat } from "@/lib/active-heat-action";
import HeatReturnReminder from "@/app/components/HeatReturnReminder";
import { getHeatReturnReminder } from "@/lib/heat-return-monitoring";
import { parseReproductionRules } from "@/lib/reproduction-rules";
import { getWeaningDryOffCandidates } from "@/lib/weaning-dry-off-data";
import WeaningDryOffPanel from "@/app/components/WeaningDryOffPanel";
import { neverWeighedAnimalWhere, shouldShowActiveWeighingNews } from "@/lib/weighing-news";
import { getRappelsVelage } from "@/lib/gestation-calendar";
import RappelsVelage from "@/app/components/RappelsVelage";
import {
  Baby,
  Wifi,
  AlertTriangle,
  Syringe,
  RefreshCw,
  Tag,
  Tags,
  Activity,
  HeartHandshake,
  Scale,
  Sun,
  CalendarDays,
  Stethoscope,
  Leaf,
  Home as HomeIcon,
  Scissors,
  } from "lucide-react";

async function getDashboardData() {
  await syncAutomaticEchoRequests();
  const now = new Date();
  const sevenDaysLater = addDays(now, 7);
  const thirtyDaysLater = addDays(now, 30);
  const ninetyDaysLater = addDays(now, 90);
  const twentyOneDaysLater = addDays(now, 21);
  const [
    vachesActives,
    capteurs,
    vachesAvecSaillies,
    veauxPourVaccins,
    interventionsSanitairesUrgentes,
    velagesSemaine,
    velagesPrevus,
    vaccinationPreVelage,
    bolusPreVelage,
    veauxABouclerList,
    genissesArapatrier,
    vachesACapteur,
    nbVaches,
    nbGenissesBabies,
    nbGenissesMoyennes,
    nbGenissesGrandes,
    nbMales,
    activeHeatCandidates,
    reproductionConfig,
    weaningDryOff,
    activeWeighingSession,
    neverWeighedCount,
  ] = await Promise.all([
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: false } }),
    prisma.capteurVelage.findMany({ orderBy: { numero: "asc" } }),
    prisma.animal.findMany({
      where: { statut: "ACTIF", sexbov: "F", estGenisse: false },
      include: {
        saillies: {
          orderBy: { date: "desc" },
          take: 1,
          include: { gestation: true },
        },
        velagesVache: { orderBy: { date: "desc" }, take: 1 },
      },
    }),
    prisma.animal.findMany({
      where: { statut: "ACTIF", danais: { gte: addDays(now, -730) } },
      include: { vaccinations: { select: { vaccin: true, date: true } } },
    }),
    prisma.evenementSanitaire.findMany({
      where: { resolu: false },
      orderBy: { date: "desc" },
      select: {
        id: true,
        type: true,
        categorie: true,
        date: true,
        animal: { select: { nutrav: true } },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, -14), lte: sevenDaysLater },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, -14), lte: thirtyDaysLater },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: twentyOneDaysLater, lte: ninetyDaysLater },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: twentyOneDaysLater, lte: addDays(now, 45) },
      },
    }),
    prisma.animal.findMany({
      where: {
        statut: "ACTIF",
        boucleFaite: false,
        velageVeau: { isNot: null },
      },
      select: {
        nutrav: true,
        nobovi: true,
        danais: true,
        velageVeau: {
          select: { vache: { select: { nutrav: true, nobovi: true } } },
        },
      },
      orderBy: { danais: "asc" },
    }),
    prisma.gestation.findMany({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, 30), lte: ninetyDaysLater },
        saillie: {
          animal: { statut: "ACTIF", velagesVache: { none: {} } },
        },
      },
      select: {
        dateVelagePrevue: true,
        saillie: { select: { animal: { select: { nutrav: true, nobovi: true } } } },
      },
      orderBy: { dateVelagePrevue: "asc" },
    }),
    prisma.gestation.findMany({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, -14), lte: addDays(now, 23) },
      },
      select: {
        dateVelagePrevue: true,
        saillie: { select: { animal: { select: { nutrav: true, nobovi: true } } } },
      },
      orderBy: { dateVelagePrevue: "asc" },
    }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: false } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: true, danais: { gte: addDays(now, -365) } } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: true, danais: { gte: addDays(now, -730), lt: addDays(now, -365) } } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: true, danais: { gte: addDays(now, -1095), lt: addDays(now, -730) } } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "M" } }),
    prisma.animal.findMany({
      where: {
        statut: "ACTIF",
        sexbov: "F",
        chaleurs: { some: {} },
      },
      select: {
        id: true,
        nutrav: true,
        nobovi: true,
        reproductionEtatManuel: true,
        reproductionEtatModifieAt: true,
        chaleurs: {
          orderBy: { date: "desc" },
          take: 1,
          select: { id: true, date: true },
        },
        saillies: {
          select: {
            date: true,
            createdAt: true,
            gestation: { select: { etat: true } },
          },
        },
        velagesVache: {
          orderBy: { date: "desc" },
          take: 1,
          select: { date: true },
        },
      },
    }),
    prisma.exploitationConfig.findUnique({
      where: { id: "singleton" },
      select: { reproductionRulesJson: true, reproReposObjectifJours: true },
    }).catch(() => null),
    getWeaningDryOffCandidates(now),
    prisma.weighingSession.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { startedAt: "desc" },
      select: { id: true, startedAt: true, status: true, _count: { select: { pesees: true } } },
    }),
    prisma.animal.count({ where: neverWeighedAnimalWhere(now) }),
  ]);

  const reproductionRules = parseReproductionRules(reproductionConfig?.reproductionRulesJson);
  const activeHeats = activeHeatCandidates
    .map((animal) => ({
      animal,
      heat: getActiveHeat(animal.chaleurs, animal.saillies, now),
    }))
    .filter((item): item is typeof item & { heat: { date: Date } } => item.heat !== null)
    .sort((a, b) => b.heat.date.getTime() - a.heat.date.getTime());
  const heatReturnReminders = reproductionRules.heatReturnMonitoring.showOnHome
    ? activeHeatCandidates
      .map((animal) => ({
        animal,
        reminder: getHeatReturnReminder(
          animal.chaleurs,
          animal.saillies,
          animal.velagesVache[0]?.date ?? null,
          reproductionRules.heatReturnMonitoring,
          now,
          ["VERT", "ROSE"].includes(effectiveManualReproduction(animal.reproductionEtatManuel, animal.reproductionEtatModifieAt, animal.velagesVache[0]?.date ?? null) ?? "")
        ),
      }))
      .filter((item): item is typeof item & { reminder: NonNullable<typeof item.reminder> } => item.reminder !== null)
      .sort((left, right) => right.reminder.heat.date.getTime() - left.reminder.heat.date.getTime())
    : [];

  let vachesPleine = 0;
  let aEchographier = 0;
  let vachesVidesEnRetard = 0;
  const motherReproductionStatuses: Record<string, EtatGestation> = {};

  for (const vache of vachesAvecSaillies) {
    const derniereSaillie = vache.saillies[0]?.date ?? null;
    const gestation = vache.saillies[0]?.gestation ?? null;
    const dateVelagePrevue = gestation?.dateVelagePrevue ?? null;
    const etatGestation = gestation?.etat ?? null;
    const dernierVelage = vache.velagesVache[0]?.date ?? null;

    const etat = getEtatGestation(
      derniereSaillie,
      etatGestation,
      dateVelagePrevue,
      dernierVelage,
      false,
      reproductionConfig?.reproReposObjectifJours ?? 60
    );
    const effective = effectiveManualReproduction(vache.reproductionEtatManuel as EtatGestation | null, vache.reproductionEtatModifieAt, dernierVelage) ?? etat;
    motherReproductionStatuses[vache.id] = effective;

    if (effective === "VERT" || effective === "ROSE") vachesPleine++;
    if (vache.aEchographier) aEchographier++;
    if (effective === "ROUGE") vachesVidesEnRetard++;
  }

  let veauxAVacciner = 0;
  for (const animal of veauxPourVaccins) {
    const ageJours = differenceInDays(now, animal.danais);
    if (ageJours <= 365 * 2) {
      const vaccinsManquants = getVaccinsManquants(
        animal.danais,
        animal.vaccinations.map((v) => ({ vaccin: v.vaccin, date: v.date }))
      );
      if (vaccinsManquants.length > 0) veauxAVacciner++;
    }
  }

  // Statistiques mortalité de l'année en cours (dans le Promise.all au dessus idéalement, ici isolé pour lisibilité)
  const debutAnnee = new Date(`${now.getFullYear()}-01-01`);
  const mortsAnnee = await prisma.sortie.findMany({
    where: { type: "MORT", date: { gte: debutAnnee } },
    select: { causeMortalite: true },
  });
  const mortsCount = mortsAnnee.length;
  const causeMapMort = new Map<string, number>();
  for (const m of mortsAnnee) {
    if (m.causeMortalite) {
      causeMapMort.set(m.causeMortalite, (causeMapMort.get(m.causeMortalite) ?? 0) + 1);
    }
  }
  const mortsParCause = [...causeMapMort.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cause, count]) => ({
      cause,
      count,
      pct: mortsCount > 0 ? Math.round((count / mortsCount) * 100) : 0,
    }));
  const mortsAnneeSansProbleme = mortsAnnee.filter((m) => !m.causeMortalite).length;
  const totalTroupeauActif = nbVaches + nbGenissesBabies + nbGenissesMoyennes + nbGenissesGrandes + nbMales;
  const tauxMortaliteAnnee =
    (totalTroupeauActif + mortsCount) > 0
      ? Math.round((mortsCount / (totalTroupeauActif + mortsCount)) * 100)
      : 0;

  const pctPleine =
    vachesActives > 0 ? Math.round((vachesPleine / vachesActives) * 100) : 0;

  const bouclageItems: ChecklistItem[] = veauxABouclerList.map((a) => {
    const ageJours = differenceInDays(now, a.danais);
    const mere = a.velageVeau?.vache;
    return {
      nutrav: a.nutrav,
      nom: a.nobovi ?? null,
      ageLabel: `${ageJours} j`,
      extra: mere
        ? `Mère: ${mere.nutrav}${mere.nobovi ? " " + mere.nobovi : ""}`
        : undefined,
      isUrgent: ageJours >= 15,
      apiField: "boucleFaite",
    };
  });

  const evenementsSanitairesUrgents = interventionsSanitairesUrgentes.length;

  return {
    vachesActives,
    capteurs,
    vachesPleine,
    pctPleine,
    aEchographier,
    veauxAVacciner,
    velagesPrevus,
    velagesSemaine,
    vachesVidesEnRetard,
    evenementsSanitairesUrgents,
    interventionsSanitairesUrgentes,
    vaccinationPreVelage,
    bolusPreVelage,
    bouclageItems,
    weaningDryOff,
    motherReproductionStatuses,
    genissesArapatrier,
    vachesACapteur,
    nbVaches,
    nbGenissesBabies,
    nbGenissesMoyennes,
    nbGenissesGrandes,
    nbMales,
    mortsCount,
    mortsParCause,
    mortsAnneeSansProbleme,
    tauxMortaliteAnnee,
    activeHeats,
    heatReturnReminders,
    activeWeighingSession,
    neverWeighedCount,
  };
}

async function getNotesTerrain() {
  try {
    return await prisma.noteTerrain.findMany({
      where: { traitee: false },
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return [];
  }
}

interface PageProps {
  searchParams: Promise<{ imprimer?: string }>;
}

export default async function Dashboard({ searchParams }: PageProps) {
  const { imprimer } = await searchParams;
  const printMode = Boolean(imprimer);
  const [data, notesTerrain, lotBoucles, rappelsVelage] = await Promise.all([
    getDashboardData(),
    getNotesTerrain(),
    obtenirLotBouclesActif(),
    getRappelsVelage(new Date()),
  ]);
  const capteursActifs = data.capteurs.filter((c) => c.actif);
  const capteursActifsNutravs = new Set(capteursActifs.map((c) => c.animalNutrav).filter(Boolean));
  const weaningThresholdNews = data.weaningDryOff.candidates.filter(
    (candidate) =>
      candidate.reachedThresholdToday && candidate.needsWeaning
  );
  const weaningDryOffNowCount = data.weaningDryOff.candidates.filter(
    (candidate) =>
      candidate.window === "NOW" && !candidate.recentlyWeaned
  ).length;
  const showActiveWeighingNews = shouldShowActiveWeighingNews(
    data.activeWeighingSession
      ? { status: data.activeWeighingSession.status, weightCount: data.activeWeighingSession._count.pesees }
      : null,
  );

  const vachesACapteurSansCapteur = data.vachesACapteur.filter(
    (g) => !capteursActifsNutravs.has(g.saillie.animal.nutrav)
  );

  const hasRepro =
    data.vachesVidesEnRetard > 0 ||
    data.aEchographier > 0 ||
    data.velagesSemaine > 0 ||
    data.activeHeats.length > 0 ||
    data.heatReturnReminders.length > 0 ||
    data.genissesArapatrier.length > 0 ||
    vachesACapteurSansCapteur.length > 0;

  const hasSante =
    data.evenementsSanitairesUrgents > 0 ||
    data.bolusPreVelage > 0;

  const annee = new Date().getFullYear();

  const sectionReproVelage = hasRepro ? (
    <div data-layout-section="accueil-reproduction-velage" data-layout-label="Reproduction & Vêlage" className="bg-white rounded-xl shadow p-4">
      <h3 className="font-semibold text-gray-800 mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Baby size={18} className="text-pink-500" />
          Reproduction &amp; Vélage
        </div>
        {!printMode && <PrintSectionButton printKey="repro-velage" />}
      </h3>
      <div className="mb-3">
      </div>
      <div className="space-y-2">
        {data.vachesVidesEnRetard > 0 && (
          <Link
            href="/reproduction?filtre=ROUGE"
            className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200"
          >
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-red-600" />
              <span className="text-sm font-medium text-red-800">Vaches vides en retard</span>
            </div>
            <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full">
              {data.vachesVidesEnRetard}
            </span>
          </Link>
        )}
        {data.aEchographier > 0 && (
          <Link
            href="/reproduction"
            className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-200"
          >
            <div className="flex items-center gap-2">
              <RefreshCw size={16} className="text-yellow-600" />
              <span className="text-sm font-medium text-yellow-800">Vaches à échographier</span>
            </div>
            <span className="bg-yellow-400 text-black text-xs font-bold px-2 py-1 rounded-full">
              {data.aEchographier}
            </span>
          </Link>
        )}
        {data.velagesSemaine > 0 && (
          <Link
            href="/velage"
            className={`flex items-center justify-between p-3 rounded-lg border ${VELAGE_IMMINENT_COLORS.surface} ${VELAGE_IMMINENT_COLORS.border}`}
          >
            <div className="flex items-center gap-2">
              <Baby size={16} className={VELAGE_IMMINENT_COLORS.text} />
              <span className={`text-sm font-medium ${VELAGE_IMMINENT_COLORS.text}`}>Vélages prévus cette semaine</span>
            </div>
            <span className={`${VELAGE_IMMINENT_COLORS.badge} text-xs font-bold px-2 py-1 rounded-full`}>
              {data.velagesSemaine}
            </span>
          </Link>
        )}
        {vachesACapteurSansCapteur.length > 0 && (
          <Link
            href="/velage"
            className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200"
          >
            <div className="flex items-center gap-2">
              <Wifi size={16} className="text-orange-600" />
              <div>
                <div className="text-sm font-medium text-orange-800">Poser capteur vélage</div>
                <div className="text-xs text-orange-600 mt-0.5">
                  {vachesACapteurSansCapteur.map((g) =>
                    g.saillie.animal.nobovi ?? g.saillie.animal.nutrav
                  ).join(", ")}
                </div>
              </div>
            </div>
            <span className="bg-orange-500 text-white text-xs font-bold px-2 py-1 rounded-full">
              {vachesACapteurSansCapteur.length}
            </span>
          </Link>
        )}
        {data.genissesArapatrier.length > 0 && (
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-600" />
                <span className="text-sm font-medium text-amber-800">Génisses à rapatrier à la ferme</span>
              </div>
              <span className="bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                {data.genissesArapatrier.length}
              </span>
            </div>
            <div className="space-y-1">
              {data.genissesArapatrier.map((g, i) => {
                const jours = g.dateVelagePrevue
                  ? differenceInDays(g.dateVelagePrevue, new Date())
                  : null;
                return (
                  <div key={i} className="flex items-center justify-between text-xs text-amber-700">
                    <Link href={`/troupeau/${g.saillie.animal.nutrav}`} className="font-mono bg-white border border-amber-200 px-1.5 py-0.5 rounded">
                      {g.saillie.animal.nutrav}
                    </Link>
                    <span>{g.saillie.animal.nobovi ?? <em className="opacity-50 not-italic">sans nom</em>}</span>
                    {jours !== null && (
                      <span className="font-semibold">J-{jours}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-amber-600 mt-2 italic">⚠️ Primipare — surveillance renforcée requise</p>
          </div>
        )}
      </div>
    </div>
  ) : null;

  const sectionSanteVaccins = hasSante ? (
    <div data-layout-section="accueil-sante-vaccins" data-layout-label="Santé & Vaccins" className="bg-white rounded-xl shadow p-4">
      <h3 className="font-semibold text-gray-800 mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={18} className="text-red-500" />
          Santé &amp; Vaccins
        </div>
        {!printMode && <PrintSectionButton printKey="sante-vaccins" />}
      </h3>
      <div className="space-y-2">
        {data.evenementsSanitairesUrgents > 0 && (
          <Link
            href="/sanitaire"
            className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200"
          >
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-red-600" />
              <span className="text-sm font-medium text-red-800">Interventions sanitaires urgentes</span>
            </div>
            <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full">
              {data.evenementsSanitairesUrgents}
            </span>
          </Link>
        )}
        {data.bolusPreVelage > 0 && (
          <Link
            href="/sanitaire"
            className="flex items-center justify-between p-3 bg-amber-50 rounded-lg border border-amber-200"
          >
            <div className="flex items-center gap-2">
              <Syringe size={16} className="text-amber-600" />
              <span className="text-sm font-medium text-amber-800">
                Bolus / Métrabol pré-vélage (J-45 à J-21)
              </span>
            </div>
            <span className="bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded-full">
              {data.bolusPreVelage}
            </span>
          </Link>
        )}
        <Link href="/sanitaire/vaccins" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm font-semibold text-green-900">
          <Syringe size={16} /> Ouvrir le tableau vaccinal
        </Link>
      </div>
    </div>
  ) : null;

  const sectionVeauxBoucler = (
    <ChecklistSection
      title="Veaux à boucler"
      icon={<Tag size={18} />}
      items={data.bouclageItems}
      actionLabel="Bouclé"
      color="orange"
      printKey={printMode ? undefined : "veaux-boucler"}
      printMode={printMode}
    />
  );

  const sectionStatsRapides = (
    <Collapsible title="Stats rapides" defaultOpen={true} printKey={printMode ? undefined : "stats-rapides"}>
      <div className="grid grid-cols-2 gap-3">
        <div className="text-center p-3 bg-green-50 rounded-lg">
          <div className="text-2xl font-bold text-green-700">{data.pctPleine}%</div>
          <div className="text-xs text-gray-600 mt-1">Vaches gestantes</div>
          <div className="text-xs text-gray-400">
            {data.vachesPleine} / {data.vachesActives}
          </div>
        </div>
        <div className={`text-center p-3 rounded-lg ${VELAGE_IMMINENT_COLORS.surface}`}>
          <div className={`text-2xl font-bold ${VELAGE_IMMINENT_COLORS.text}`}>{data.velagesPrevus}</div>
          <div className="text-xs text-gray-600 mt-1">Vélages prévus</div>
          <div className="text-xs text-gray-400">30 prochains jours</div>
        </div>
        <div className="text-center p-3 bg-yellow-50 rounded-lg">
          <div className="text-2xl font-bold text-yellow-600">{data.aEchographier}</div>
          <div className="text-xs text-gray-600 mt-1">À échographier</div>
          <div className="text-xs text-gray-400">Saillies 35-45j</div>
        </div>
        <Link href="/sanitaire/vaccins" className="rounded-lg bg-blue-50 p-3 text-center">
          <div className="text-sm font-bold text-blue-700">Tableau vaccinal</div>
          <div className="mt-1 text-xs text-gray-600">Faits et à faire par animal</div>
        </Link>
      </div>
    </Collapsible>
  );

  const sectionMortalite = (
    <Collapsible
      title={<span className="flex items-center gap-2">💀 Mortalité {annee}</span>}
      badge={data.mortsCount > 0 ? `${data.mortsCount} décès` : "0 décès"}
      badgeColor={data.mortsCount > 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"}
      defaultOpen={printMode}
      printKey={printMode ? undefined : "mortalite"}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <div className="text-2xl font-bold text-red-600">{data.mortsCount}</div>
            <div className="text-xs text-gray-600 mt-1">Décès cette année</div>
          </div>
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <div className="text-2xl font-bold text-red-600">{data.tauxMortaliteAnnee}%</div>
            <div className="text-xs text-gray-600 mt-1">Taux mortalité</div>
          </div>
        </div>
        {data.mortsParCause.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Répartition par cause</p>
            {data.mortsParCause.map((s) => (
              <div key={s.cause} className="flex items-center gap-3">
                <span className="text-xs text-gray-600 w-28 shrink-0 truncate">{s.cause}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                  <div className="bg-red-400 h-2 rounded-full" style={{ width: `${s.pct}%` }} />
                </div>
                <span className="text-xs font-semibold text-gray-700 w-10 text-right shrink-0">{s.pct}%</span>
                <span className="text-xs text-gray-400 shrink-0">×{s.count}</span>
              </div>
            ))}
          </div>
        )}
        {data.mortsAnneeSansProbleme > 0 && (
          <p className="text-xs text-gray-400 italic">
            + {data.mortsAnneeSansProbleme} mort{data.mortsAnneeSansProbleme > 1 ? "s" : ""} sans cause renseignée
          </p>
        )}
        {data.mortsCount === 0 && (
          <p className="text-sm text-gray-400 text-center py-2">Aucun décès enregistré cette année</p>
        )}
      </div>
    </Collapsible>
  );

  const sectionComposition = (
    <Collapsible
      title={
        <span className="flex items-center gap-2">
          <CowIcon size={14} className="text-green-700" />
          Composition du troupeau
        </span>
      }
      count={data.nbVaches + data.nbGenissesBabies + data.nbGenissesMoyennes + data.nbGenissesGrandes + data.nbMales}
      defaultOpen={true}
      printKey={printMode ? undefined : "composition-troupeau"}
    >
      <div className="space-y-1.5">
        {([
          { label: "Vaches", count: data.nbVaches, color: "bg-green-100 text-green-700", href: "/troupeau?categorie=VACHE" },
          { label: "Génisses < 1 an", count: data.nbGenissesBabies, color: "bg-sky-100 text-sky-700", href: "/troupeau?categorie=VELLE" },
          { label: "Génisses 1–2 ans", count: data.nbGenissesMoyennes, color: "bg-indigo-100 text-indigo-700", href: "/troupeau?categorie=MOYENNE_GENISSE" },
          { label: "Génisses 2–3 ans", count: data.nbGenissesGrandes, color: "bg-purple-100 text-purple-700", href: "/troupeau?categorie=GRANDE_GENISSE" },
          { label: "Mâles", count: data.nbMales, color: "bg-gray-100 text-gray-600", href: "/troupeau?sexe=M" },
        ] as const).map(({ label, count, color, href }) => (
          <Link key={label} href={href} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
            <span className="text-sm text-gray-700">{label}</span>
            <span className={`text-sm font-bold px-2.5 py-0.5 rounded-full ${color}`}>{count}</span>
          </Link>
        ))}
      </div>
    </Collapsible>
  );

  const sectionCapteurs = (
    <Collapsible
      title={
        <span className="flex items-center gap-2">
          <Wifi size={14} className="text-green-700" />
          Capteurs vélage
        </span>
      }
      badge={capteursActifs.length === 0 ? "Aucun actif" : `${capteursActifs.length} actif${capteursActifs.length > 1 ? "s" : ""}`}
      badgeColor={capteursActifs.length > 0 ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}
      defaultOpen={printMode}
      printKey={printMode ? undefined : "capteurs-velage"}
    >
      <div className="grid grid-cols-2 gap-2">
        {data.capteurs.map((capteur) => (
          <div
            key={capteur.id}
            className={`p-3 rounded-lg border ${
              capteur.actif ? "bg-green-50 border-green-300" : "bg-gray-50 border-gray-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-700">Capteur {capteur.numero}</span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  capteur.actif ? "bg-green-500 text-white" : "bg-gray-400 text-white"
                }`}
              >
                {capteur.actif ? "ACTIF" : "LIBRE"}
              </span>
            </div>
            {capteur.actif && capteur.animalNom && (
              <div className="text-xs text-gray-600 mt-1">
                {capteur.animalNom} - {capteur.animalNutrav}
              </div>
            )}
            {capteur.actif && capteur.dateAttribution && (
              <div className="text-xs text-gray-400">
                Depuis le {new Date(capteur.dateAttribution).toLocaleDateString("fr-FR")}
              </div>
            )}
          </div>
        ))}
      </div>
    </Collapsible>
  );

  // ── Ma journée ──────────────────────────────────────────────────────────
  // « Aujourd'hui » : ce qui a une échéance immédiate.
  // « Cette semaine » : ce qui se prépare, sans se presser.
  // « À suivre » : les indicateurs de fond, repliés pour ne pas peser.
  const identificationTotal = data.bouclageItems.length;
  const identificationEnRetard = data.bouclageItems.filter((item) => item.isUrgent).length;
  const identificationBientot = identificationTotal - identificationEnRetard;

  const suivisEcho = data.interventionsSanitairesUrgentes.filter((intervention) =>
    intervention.categorie===ECHO_ACTION_CATEGORY || ["Métrite", "Metrabol à prévoir", "Métrabole à prévoir", "Estrumate à prévoir", "À revérifier", "Bolus à prévoir"].includes(intervention.type)
  );
  const resumeSuivisEcho = [...new Set(suivisEcho.map(i=>i.type))]
    .map((type) => {
      const numeros = suivisEcho.filter((intervention) => intervention.type === type).map((intervention) => intervention.categorie===ECHO_ACTION_CATEGORY?`${intervention.animal.nutrav} (${intervention.date.toLocaleDateString("fr-FR",{day:"numeric",month:"numeric",timeZone:"Europe/Paris"})})`:intervention.animal.nutrav);
      return numeros.length > 0 ? `${type} : ${numeros.join(", ")}` : null;
    })
    .filter(Boolean)
    .join(" · ");
  const santeSummary = resumeSuivisEcho || `${data.evenementsSanitairesUrgents} soin${data.evenementsSanitairesUrgents > 1 ? "s" : ""} ou observation${data.evenementsSanitairesUrgents > 1 ? "s" : ""} pas encore clôturé${data.evenementsSanitairesUrgents > 1 ? "s" : ""}`;

  const joursDesVelages = data.vachesACapteur
    .map((gestation) => gestation.dateVelagePrevue
      ? differenceInDays(gestation.dateVelagePrevue, new Date())
      : null)
    .filter((jours): jours is number => jours !== null);
  const prochainVelageJours = joursDesVelages.length > 0 ? Math.min(...joursDesVelages) : null;
  const velageSummary = prochainVelageJours === null
    ? "Échéance à vérifier"
    : prochainVelageJours < 0
      ? `Un terme passé depuis ${Math.abs(prochainVelageJours)} jour${Math.abs(prochainVelageJours) > 1 ? "s" : ""}`
      : prochainVelageJours === 0
        ? "Un terme prévu aujourd’hui"
        : `Prochain terme dans ${prochainVelageJours} jour${prochainVelageJours > 1 ? "s" : ""}`;

  const lotBouclesBas = Boolean(lotBoucles && lotBoucles.prochainIndex >= Math.ceil(lotBoucles.quantite * 0.75));
  const lotBouclesEpuise = Boolean(lotBoucles && lotBoucles.prochainIndex >= lotBoucles.quantite);
  const totalAnimauxActifs = data.nbVaches + data.nbGenissesBabies + data.nbGenissesMoyennes + data.nbGenissesGrandes + data.nbMales;

  const nbAujourdhui =
    data.activeHeats.length +
    (data.velagesSemaine > 0 ? 1 : 0) +
    (rappelsVelage.length > 0 ? 1 : 0) +
    (data.evenementsSanitairesUrgents > 0 ? 1 : 0) +
    (identificationEnRetard > 0 ? 1 : 0) +
    (showActiveWeighingNews ? 1 : 0);
  const nbSemaine =
    data.heatReturnReminders.length +
    (data.aEchographier > 0 ? 1 : 0) +
    (data.bolusPreVelage > 0 ? 1 : 0) +
    (vachesACapteurSansCapteur.length > 0 ? 1 : 0) +
    (data.genissesArapatrier.length > 0 ? 1 : 0) +
    (data.neverWeighedCount > 0 ? 1 : 0) +
    weaningThresholdNews.length +
    (data.weaningDryOff.candidates.length > 0 ? 1 : 0) +
    (identificationBientot > 0 ? 1 : 0) +
    (lotBouclesBas ? 1 : 0);

  if (printMode) {
    const sections: Record<string, React.ReactNode> = {
      "repro-velage": sectionReproVelage,
      "sante-vaccins": sectionSanteVaccins,
      "veaux-boucler": sectionVeauxBoucler,
      "stats-rapides": sectionStatsRapides,
      mortalite: sectionMortalite,
      "composition-troupeau": sectionComposition,
      "capteurs-velage": sectionCapteurs,
    };
    const section = sections[imprimer as string];

    return (
      <div className="p-4 max-w-2xl mx-auto space-y-4">
        <BackButton label="Retour" className="print:hidden inline-flex items-center gap-1 text-sm text-gray-500" iconSize={16} />
        {section ?? (
          <p className="text-sm text-gray-400">Rien à imprimer pour cette section.</p>
        )}
        <AutoPrint />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:max-w-3xl">
      <AccueilBonjour aujourdhui={nbAujourdhui} semaine={nbSemaine} />

      {notesTerrain.length > 0 && (
        <NotesTerrain initialNotes={notesTerrain.map((note) => ({ ...note, createdAt: note.createdAt.toISOString() }))} />
      )}

      <JourneeSection
        id="accueil-aujourdhui"
        titre="Aujourd’hui"
        icon={Sun}
        sousTitre="Le plus important d’abord"
        messageVide="Rien qui presse aujourd’hui. Bonne journée !"
      >
        {rappelsVelage.length > 0 && <RappelsVelage rappels={rappelsVelage} />}
        {data.activeHeats.map(({ animal, heat }) => (
          <ActiveHeatAction
            key={animal.id}
            animalId={animal.id}
            animalLabel={`${animal.nutrav}${animal.nobovi ? ` — ${animal.nobovi}` : ""}`}
            observedAt={heat.date.toISOString()}
            variant="home"
          />
        ))}
        {data.velagesSemaine > 0 && (
          <JourneeCarte icon={Baby} titre="Vêlages à surveiller" nombre={data.velagesSemaine} detail={velageSummary} href="/velage" ton="attention" />
        )}
        {data.evenementsSanitairesUrgents > 0 && (
          <JourneeCarte icon={Stethoscope} titre="Santé à suivre" nombre={data.evenementsSanitairesUrgents} detail={santeSummary} href="/sanitaire" ton="attention" />
        )}
        {identificationEnRetard > 0 && (
          <JourneeCarte icon={Tag} titre="Veaux à boucler" nombre={identificationEnRetard} detail="Nés depuis plus de 15 jours" href="/troupeau/identification" action="Boucler" ton="attention" />
        )}
        {showActiveWeighingNews && data.activeWeighingSession && (
          <HomeActiveWeighingNews session={{
            id: data.activeWeighingSession.id,
            startedAt: data.activeWeighingSession.startedAt.toISOString(),
            weightCount: data.activeWeighingSession._count.pesees,
          }} />
        )}
      </JourneeSection>

      <AccueilQuickActions />

      <JourneeSection
        id="accueil-cette-semaine"
        titre="Cette semaine"
        icon={CalendarDays}
        sousTitre="À prévoir, sans se presser"
        messageVide="Rien à prévoir pour les prochains jours."
      >
        {data.heatReturnReminders.map(({ animal, reminder }) => (
          <HeatReturnReminder
            key={`heat-return-${animal.id}`}
            animalId={animal.id}
            animalNumber={animal.nutrav}
            animalName={animal.nobovi}
            heatDate={reminder.heat.date.toISOString()}
            day={reminder.day}
            hasBreedingAfterHeat={reminder.hasBreedingAfterHeat}
            variant="home"
          />
        ))}
        {data.aEchographier > 0 && (
          <JourneeCarte icon={RefreshCw} titre="Échographies à prévoir" nombre={data.aEchographier} detail="Saillies de 35 à 45 jours" href="/reproduction" />
        )}
        {data.bolusPreVelage > 0 && (
          <JourneeCarte icon={Syringe} titre="Bolus ou Métrabol avant vêlage" nombre={data.bolusPreVelage} detail="Vaches entre J-45 et J-21 du terme" href="/sanitaire" />
        )}
        {vachesACapteurSansCapteur.length > 0 && (
          <JourneeCarte
            icon={Wifi}
            titre="Capteurs de vêlage à poser"
            nombre={vachesACapteurSansCapteur.length}
            detail={vachesACapteurSansCapteur.map((g) => g.saillie.animal.nobovi ?? g.saillie.animal.nutrav).join(", ")}
            href="/velage"
          />
        )}
        {data.genissesArapatrier.length > 0 && (
          <JourneeCarte icon={HomeIcon} titre="Génisses à ramener à la ferme" nombre={data.genissesArapatrier.length} detail="Premier vêlage : on les garde à l’œil">
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {data.genissesArapatrier.map((g, i) => {
                const jours = g.dateVelagePrevue ? differenceInDays(g.dateVelagePrevue, new Date()) : null;
                return (
                  <li key={i}>
                    <Link href={`/troupeau/${g.saillie.animal.nutrav}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-gray-50 px-2 text-xs text-gray-800 ring-1 ring-gray-200">
                      <span className="font-mono font-semibold">{g.saillie.animal.nutrav}</span>
                      {g.saillie.animal.nobovi && <span>{g.saillie.animal.nobovi}</span>}
                      {jours !== null && <span className="text-gray-500">J-{jours}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </JourneeCarte>
        )}
        {data.neverWeighedCount > 0 && (
          <div className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-l-4 border-gray-100 border-l-sky-300 bg-white px-3 py-2.5 shadow-sm">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-800">
              <Scale size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-gray-900">
                Veaux jamais pesés
                <span className="ml-1.5 font-semibold tabular-nums text-gray-500">· {data.neverWeighedCount}</span>
              </p>
              <p className="text-xs text-gray-600">Animaux de 10 mois ou plus</p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto sm:shrink-0">
              <Link href="/troupeau/pesee/jamais-peses" className="flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-green-800 hover:bg-green-50">Voir la liste</Link>
              <Link href="/troupeau/pesee" className="flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-green-800 hover:bg-green-50">Démarrer une pesée</Link>
            </div>
          </div>
        )}
        {weaningThresholdNews.map((candidate) => (
          <JourneeCarte
            key={`weaning-threshold-${candidate.calf.id}`}
            icon={Scissors}
            titre={`Sevrage à prévoir · ${candidate.calf.nutrav}${candidate.calf.nobovi ? ` ${candidate.calf.nobovi}` : ""}`}
            detail="Le veau a atteint l’âge prévu"
            href="/troupeau/sevrage"
          />
        ))}
        {data.weaningDryOff.candidates.length > 0 && (
          <WeaningDryOffPanel
            initialCandidates={data.weaningDryOff.candidates}
            thresholdMonths={data.weaningDryOff.thresholdMonths}
            motherReproductionStatuses={data.motherReproductionStatuses}
            compact
          />
        )}
        {identificationBientot > 0 && (
          <JourneeCarte icon={Tag} titre="Veaux à boucler bientôt" nombre={identificationBientot} detail="Nés depuis moins de 15 jours" href="/troupeau/identification" />
        )}
        {lotBouclesBas && (
          <JourneeCarte
            icon={Tags}
            titre={lotBouclesEpuise ? "Plus de boucles dans le lot" : "Boucles bientôt épuisées"}
            detail={lotBouclesEpuise ? "Ajoute un nouveau lot dans les Paramètres." : "Pense à commander un nouveau lot."}
            href="/config/troupeau"
            ton={lotBouclesEpuise ? "attention" : "doux"}
          />
        )}
      </JourneeSection>

      {data.vachesVidesEnRetard > 0 && (
        <details
          data-layout-section="accueil-a-suivre"
          data-layout-label="À suivre, sans urgence"
          className="group rounded-2xl bg-white shadow-sm"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-base font-bold text-gray-900">
                <Leaf size={18} className="text-green-700" />
                À suivre, sans urgence
              </span>
              <span className="block text-xs text-gray-500">Pour faire le point quand tu as le temps</span>
            </span>
            <span className="text-sm font-bold text-gray-400 transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
          </summary>
          <div className="space-y-2 border-t border-gray-100 p-3">
            <JourneeCarte
              icon={Activity}
              titre="Vaches vides depuis longtemps"
              nombre={data.vachesVidesEnRetard}
              detail="À revoir au prochain point reproduction"
              href="/reproduction?filtre=ROUGE"
            />
          </div>
        </details>
      )}

      <section data-layout-section="accueil-troupeau-bref" data-layout-label="Le troupeau en bref" className="space-y-2">
        <h2 className="flex items-center gap-2 px-1 text-base font-bold text-gray-900">
          <CowIcon size={18} className="text-green-700" />
          Le troupeau en bref
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Link href="/troupeau" className="rounded-2xl bg-white p-3 shadow-sm transition hover:bg-gray-50">
            <div className="text-2xl font-black tabular-nums text-green-800">{totalAnimauxActifs}</div>
            <div className="text-xs text-gray-600">Animaux au troupeau</div>
          </Link>
          <Link href="/troupeau?categorie=VACHE" className="rounded-2xl bg-white p-3 shadow-sm transition hover:bg-gray-50">
            <div className="text-2xl font-black tabular-nums text-green-800">{data.vachesActives}</div>
            <div className="text-xs text-gray-600">Vaches</div>
          </Link>
          <Link href="/reproduction" className="rounded-2xl bg-white p-3 shadow-sm transition hover:bg-gray-50">
            <div className="text-2xl font-black tabular-nums text-emerald-700">{data.pctPleine}%</div>
            <div className="text-xs text-gray-600">Vaches gestantes</div>
            <div className="text-[11px] text-gray-400">{data.vachesPleine} sur {data.vachesActives}</div>
          </Link>
          <Link href="/velage" className="rounded-2xl bg-white p-3 shadow-sm transition hover:bg-gray-50">
            <div className="text-2xl font-black tabular-nums text-rose-700">{data.velagesPrevus}</div>
            <div className="text-xs text-gray-600">Vêlages sous 30 jours</div>
          </Link>
        </div>
      </section>

      <Link
        href="/soutien"
        data-layout-section="accueil-soutien"
        data-layout-label="Soutien et ressources"
        className="flex min-h-14 items-center gap-3 rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-gray-200 transition hover:bg-white"
      >
        <HeartHandshake size={22} className="shrink-0 text-green-700" />
        <span className="min-w-0 flex-1">
          <strong className="block text-sm text-gray-900">Soutien &amp; ressources</strong>
          <span className="block text-xs text-gray-500">Écoute, aides et contacts utiles près de chez vous</span>
        </span>
        <span className="text-lg text-gray-300" aria-hidden="true">›</span>
      </Link>
    </div>
  );
}
