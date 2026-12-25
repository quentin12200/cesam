import Link from "next/link";
import { getHerdMaternalRows } from "@/lib/maternal-herd-data";
import { candidateOwnPerformance, renewalMotherLink } from "@/lib/renewal-decision";
import BackButton from "@/app/components/BackButton";
import {
  calculateAverageFirstCalvingAge,
  auditCurrentMothers,
  estimateMotherEntryDate,
  isAutomaticPlannedExit,
  parseRenewalSettings,
  RENEWAL_PIPELINE_CATEGORIES,
  resolveCandidateParents,
  type ParentIdentity,
  type RenewalStage,
} from "@/lib/herd-renewal";
import { prisma } from "@/lib/prisma";
import { getCategorie, getCategorieLabel } from "@/lib/utils";
import { Sprout } from "lucide-react";
import RenewalDashboard, { type RenewalCandidate } from "./RenewalDashboard";

export const dynamic = "force-dynamic";

function identity(value: { id?: string | null; nutrav?: string | null; nobovi?: string | null; nupere?: string | null; nopere?: string | null } | null | undefined): ParentIdentity | null {
  if (!value) return null;
  return { id: value.id, workNumber: value.nutrav, name: value.nobovi ?? value.nopere, nationalNumber: value.nupere };
}

export default async function RenewalPage({searchParams}: {searchParams:Promise<{vue?:string}>}) {
  const {vue}=await searchParams;
  const [females, config,maternalRows] = await Promise.all([
    prisma.animal.findMany({
      where: { sexbov: "F" },
      orderBy: { danais: "asc" },
      select: {
        id: true, nutrav: true, nobovi: true, danais: true, sexbov: true, statut: true, estGenisse: true, categorie: true,
        mere: { select: { id: true, nutrav: true, nobovi: true } },
        taureau: { select: { id: true, nopere: true, nupere: true } },
        pereNomManuel: true, pereNationalManuel: true, pereTravailManuel: true,
        velageVeau: {
          select: {
            pereNom: true, pereNunati: true,
            vache: { select: { id: true, nutrav: true, nobovi: true } },
            gestation: { select: { saillie: { select: { taureau: { select: { id: true, nopere: true, nupere: true } } } } } },
          },
        },
        veauxVelage: { select: { velage: { select: { pereNom:true,pereNunati:true,vache:{select:{id:true,nutrav:true,nobovi:true}},gestation:{select:{saillie:{select:{taureau:{select:{id:true,nopere:true,nupere:true}}}}}} } } } },
        velagesVache: { orderBy: { date: "asc" }, select: { date: true } },
        saillies: {
          orderBy: { date: "desc" }, take: 1,
          select: { gestation: { select: { etat: true, dateVelagePrevue: true } } },
        },
        pesees: { orderBy: { date: "desc" }, select: { poids: true, date: true } },
      },
    }),
    prisma.exploitationConfig.findUnique({ where: { id: "singleton" }, select: { reproductionRulesJson: true } }).catch(() => null),
    getHerdMaternalRows("career"),
  ]);

  const firstCalvingAverage = calculateAverageFirstCalvingAge(females.map((animal) => ({ birthDate: animal.danais, calvings: animal.velagesVache.map((calving) => calving.date) })));
  const activeFemales = females.filter((animal) => animal.statut === "ACTIF");
  const activeWithCategory = activeFemales.map((animal) => ({
    animal,
    effectiveCategory: getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie),
  }));
  // Le vêlage réel reste la preuve forte, mais les vaches importées sans
  // historique CESAM restent visibles grâce à leur catégorie/état adulte.
  const motherAudit = auditCurrentMothers(activeWithCategory.map(({ animal, effectiveCategory }) => ({
    id: animal.id,
    hasCalving: animal.velagesVache.length > 0,
    effectiveCategory,
    estGenisse: animal.estGenisse,
    birthDate: animal.danais,
  })));
  const motherIds = new Set(motherAudit.motherIds);
  const mothers = activeWithCategory.filter(({ animal }) => motherIds.has(animal.id));
  const settings = parseRenewalSettings(config?.reproductionRulesJson, motherAudit.total);
  const pipelineCategories = new Set<string>(RENEWAL_PIPELINE_CATEGORIES);

  const maternalById=new Map(maternalRows.map(m=>[m.id,m]));
  const allCandidates: RenewalCandidate[] = activeFemales
    .filter((animal) => animal.velagesVache.length === 0)
    .map((animal) => ({ animal, category: getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie) }))
    .filter(({ category }) => pipelineCategories.has(category)||category==="PRESELECTION_GENISSE"||category==="VELLE")
    .map(({ animal, category }) => {
      const expected = animal.saillies[0]?.gestation;
      const reliableExpectedDate = expected?.dateVelagePrevue && ["VERT", "ROSE"].includes(expected.etat) ? expected.dateVelagePrevue : null;
      const entryDate = estimateMotherEntryDate({ birthDate: animal.danais, expectedCalvingDate: reliableExpectedDate, firstCalvingAverageMonths: firstCalvingAverage.medianMonths });
      const birth=animal.velageVeau??animal.veauxVelage[0]?.velage??null;
      const calvingFather = birth?.pereNom || birth?.pereNunati ? { name: birth.pereNom, nationalNumber: birth.pereNunati } : null;
      const manualFather = animal.pereNomManuel || animal.pereNationalManuel || animal.pereTravailManuel ? { name: animal.pereNomManuel, nationalNumber: animal.pereNationalManuel, workNumber: animal.pereTravailManuel } : null;
      const parents = resolveCandidateParents({ directMother: identity(animal.mere), calvingMother: identity(birth?.vache), breedingBull: identity(animal.taureau) ?? identity(birth?.gestation?.saillie?.taureau), calvingFather: calvingFather ?? manualFather });
      const motherLink=renewalMotherLink(animal.mere?.id,[animal.velageVeau?.vache.id,...animal.veauxVelage.map(v=>v.velage.vache.id)]);
      const motherConflict=motherLink.conflict;
      const maternal=motherLink.id?maternalById.get(motherLink.id)??null:null;
      return {
        id: animal.id, nutrav: animal.nutrav, name: animal.nobovi,
        birthDate: animal.danais.toISOString(), category: category as RenewalCandidate["category"], categoryLabel: getCategorieLabel(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie),
        entryDate: entryDate.toISOString(), entrySource: reliableExpectedDate ? "EXPECTED_CALVING" as const : "HISTORICAL_AVERAGE" as const,
        mother: parents.mother, father: parents.father,
        lastWeight: animal.pesees[0]?.poids ?? null, lastWeightDate: animal.pesees[0]?.date.toISOString() ?? null,
        decisionData:{maternal,motherConflict,own:candidateOwnPerformance(animal.danais,animal.pesees)},
      };
    });

  const pipeline=allCandidates.filter(c=>pipelineCategories.has(c.category));
  const preselectionCount = activeFemales.filter((animal) => animal.velagesVache.length === 0 && getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie) === "PRESELECTION_GENISSE").length;
  const automaticExitIds = mothers.filter(({ animal, effectiveCategory }) => isAutomaticPlannedExit(animal.velagesVache.length, effectiveCategory) || (["A_ENGRAISSER", "ENGRAISSEMENT"].includes(effectiveCategory) && !animal.estGenisse)).map(({ animal }) => animal.id);

  return <main className="mx-auto min-h-screen max-w-3xl bg-slate-50 p-3 pb-24 sm:p-5">
    <header className="mb-4 flex items-center gap-3">
      <BackButton className="rounded-lg bg-white p-2 text-gray-500 shadow-sm" iconSize={18} />
      <div className="min-w-0 flex-1"><h1 className="flex items-center gap-2 text-xl font-black text-gray-900"><Sprout size={21} className="text-green-700" /> Renouvellement</h1><p className="text-xs text-gray-500">Sélection aujourd’hui, entrées comme mères dans les années à venir</p></div>
    </header>
    <nav aria-label="Renouvellement" className="mb-3 flex gap-2 rounded-xl bg-slate-100 p-1 text-sm font-bold"><Link href="/troupeau/renouvellement?vue=choix" className="flex flex-1 items-center justify-center rounded-lg bg-emerald-950 px-2 py-3 text-white">Choisir les velles</Link><Link href="/troupeau/renouvellement/generations" className="flex flex-1 items-center justify-center rounded-lg bg-white px-2 py-3 text-emerald-950">Gérer les générations</Link></nav>
    <RenewalDashboard
      initialCompare={vue==="choix"}
      motherAudit={motherAudit}
      pipelineCandidates={pipeline}
      comparisonCandidates={allCandidates}
      preselectionCount={preselectionCount}
      mothers={mothers.map(({ animal, effectiveCategory }) => ({ id: animal.id, nutrav: animal.nutrav, name: animal.nobovi, category: effectiveCategory, automaticExit: automaticExitIds.includes(animal.id) }))}
      firstCalvingAverage={firstCalvingAverage}
      initialSettings={settings}
    />
  </main>;
}
