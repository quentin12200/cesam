import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, TrendingUp, ChevronRight } from "lucide-react";
import { subDays, addDays } from "date-fns";
import { getAttenteInfoForTraitement, delaisInconnus } from "@/lib/withdrawal";
import { Suspense } from "react";
import NouvelAnimalForm from "./NouvelAnimalForm";
import TroupeauScrollRestorer from "./TroupeauScrollRestorer";
import TroupeauTableau, { type AnimalRow } from "./TroupeauTableau";
import TroupeauAutoPrint from "./TroupeauAutoPrint";
import TroupeauMobileList from "./TroupeauMobileList";
import MoreMenu from "./MoreMenu";
import TroupeauTabs from "@/components/TroupeauTabs";
import { syncAutomaticEchoRequests } from "@/lib/echo-requests";
import TroupeauFilters from "./TroupeauFilters";
import { getCurrentCycleBreeding } from "@/lib/current-reproduction-cycle";
import { getCategorie, getEtatGestation } from "@/lib/utils";
import { eligibleForReproduction } from "@/lib/reproduction-entry";
import { parseReproductionRules } from "@/lib/reproduction-rules";
import { getCurrentReproductionSummary } from "@/lib/current-reproduction-summary";
import { classifyWeaningWindow } from "@/lib/weaning-dry-off";
import { workNumberFromHistoricalNational } from "@/lib/animal-genealogy";
import {
  buildTroupeauWhere,
  belongsToEchoActionList,
  filtrerAnimauxParCriteresLocaux,
  normalizeTroupeauFilters,
  type TroupeauFilterParams,
} from "@/lib/troupeau-filters";

interface PageProps {
  searchParams: Promise<{
    sexe?: string;
    q?: string;
    categorie?: string;
    tarie?: string;
    repro?: string;
    sanitaire?: string;
    sevrage?: string;
    groupe?: string;
    tri?: string;
    tri2?: string;
    multi?: string;
    nouveau?: string;
    filtres?: string;
    vue?: string;
    print?: string;
  }>;
}

async function getAnimaux(params: TroupeauFilterParams & { tri2?: string; multi?: string }) {
  await syncAutomaticEchoRequests();
  const now = new Date();
  const filters = normalizeTroupeauFilters(params);
  const where = buildTroupeauWhere(filters);

  const orderBy =
    filters.tri === "age_asc" ? { danais: "desc" as const }
    : filters.tri === "age_desc" ? { danais: "asc" as const }
    : { nutrav: "asc" as const };

  const [animauxNonFiltres, groupes, reproductionConfig] = await Promise.all([
    prisma.animal.findMany({
      where,
      orderBy,
      select: {
        id: true,
        nutrav: true,
        nobovi: true,
        nunati: true,
        danais: true,
        sexbov: true,
        statut: true,
        sortie:{select:{date:true}},
        estGenisse: true,
        race: true,
        categorie: true,
        groupeId: true,
        sevreFait: true,
        mere: { select: { nutrav: true, nobovi: true } },
        nomeip: true,
        mereNomManuel: true,
        mereTravailManuel: true,
        mereNationalManuel: true,
        numeip: true,
        pereTravailManuel: true,
        pereNationalManuel: true,
        pereNomManuel: true,
        taureau: { select: { nopere: true, nupere: true } },
        velageVeau: {
          select: {
            vache: { select: { nutrav: true, nobovi: true } },
            pereNom: true,
            pereNunati: true,
            gestation: {
              select: {
                saillie: {
                  select: {
                    taureau: { select: { nopere: true, nupere: true } },
                  },
                },
              },
            },
          },
        },
        tarieFaite: true,
        aEchographier: true,
        demandesEchographie: {
          where: { etat: "A_FAIRE" },
          orderBy: { createdAt: "desc" as const },
          take: 1,
          select: { origine: true, motif: true, etat: true },
        },
        reproductionEtatManuel: true,
        reproductionEtatModifieAt: true,
        reproductionEtatPrecedent: true,
        groupe: { select: { id: true, nom: true, couleur: true } },
        saillies: {
          orderBy: [{ date: "desc" as const }, { createdAt: "desc" as const }],
          select: {
            id: true,
            date: true,
            type: true,
            gestation: {
              select: {
                etat: true,
                dateVelagePrevue: true,
                dateEcho: true,
                resultatEcho: true,
              },
            },
          },
        },
        velagesVache: {
          orderBy: { date: "desc" as const },
          take: 1,
          select: {
            date: true,
            veau: { select: { nutrav: true, danais: true, statut: true, sevreFait: true, sortie: { select: { type: true } } } },
            veauxDetails: {
              select: {
                statut: true,
                nutrav: true,
                animal: { select: { nutrav: true, danais: true, statut: true, sevreFait: true, sortie: { select: { type: true } } } },
              },
            },
          },
        },
        pesees: {
          orderBy: { date: "desc" as const },
          take: 1,
          select: { poids: true, date: true },
        },
        traitements: {

          select: {
            dateDebut: true,
            dureeJours: true,
            notes:true,
            delaiAttenteViandeJ: true,
            delaiAttenteLaitJ: true,
            medicament: { select: { delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } },
          },
        },
      },
    }),
    prisma.groupe.findMany({ orderBy: { nom: "asc" } }),
    prisma.exploitationConfig.findUnique({
      where: { id: "singleton" },
      select: { reproReposObjectifJours: true, tarissementVeauAgeMois: true, reproductionRulesJson:true },
    }).catch(() => null),
  ]);

  const heiferEntryAgeMonths=parseReproductionRules(reproductionConfig?.reproductionRulesJson).heiferEntryAgeMonths;
  const reproEligible=(a:(typeof animauxNonFiltres)[number])=>eligibleForReproduction({sexbov:a.sexbov,danais:a.danais,referenceDate:a.sortie?.date??null,hasReproductionHistory:a.velagesVache.length>0||a.saillies.length>0,manualEcho:a.aEchographier||a.demandesEchographie.some(r=>r.origine==="MANUELLE")},heiferEntryAgeMonths,now)&&a.categorie!=="ENGRAISSEMENT";
  const animaux = filtrerAnimauxParCriteresLocaux(animauxNonFiltres, filters, now).filter(a=>!filters.repro||reproEligible(a));
  // Un moteur unique : le second critère départage uniquement les ex æquo du premier.
  const validSort = /^(numero|nom|age|sexe|categorie|repro|velage|veau)_(asc|desc)$/;
  const primarySort = filters.tri && validSort.test(filters.tri) ? filters.tri : "numero_asc";
  const secondarySort = params.multi === "1" && params.tri2 && validSort.test(params.tri2) && params.tri2.split("_")[0] !== primarySort.split("_")[0]
    ? params.tri2 : undefined;
  const categoryOrder = ["VACHE", "GRANDE_GENISSE", "MOYENNE_GENISSE", "PETITE_GENISSE"];
  const categoryRank = (a: typeof animaux[number]) => {
    const index = categoryOrder.indexOf(getCategorie(a.sexbov, a.danais, a.estGenisse, a.categorie));
    return index < 0 ? categoryOrder.length : index;
  };
  const dueDate = (a: typeof animaux[number]) => {
    const last = a.velagesVache[0]?.date ?? null;
    const breeding = getCurrentCycleBreeding(a.saillies, last);
    if (!breeding || breeding.gestation?.etat === "ROUGE" || a.reproductionEtatManuel === "ROUGE") return null;
    return (breeding.gestation?.dateVelagePrevue ?? addDays(breeding.date, 283)).getTime();
  };
  const calfNumber = (a: typeof animaux[number]) => {
    if (a.tarieFaite) return null;
    const calving = a.velagesVache[0];
    const numbers = [
      ...(calving?.veau?.statut === "ACTIF" && !calving.veau.sevreFait && calving.veau.sortie?.type !== "MORT" ? [calving.veau.nutrav] : []),
      ...(calving?.veauxDetails ?? []).filter(d => !["MORT_NE", "MORT"].includes(d.statut) && (!d.animal || (d.animal.statut === "ACTIF" && d.animal.sortie?.type !== "MORT" && !d.animal.sevreFait))).map(d => d.animal?.nutrav ?? d.nutrav).filter((n): n is string => Boolean(n)),
    ];
    return numbers.sort((a, b) => a.localeCompare(b, "fr", { numeric: true }))[0] ?? null;
  };
  const compareNullable = <T,>(a: T | null | undefined, b: T | null | undefined, direction: number, comparator: (left: T, right: T) => number) => {
    if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
    return comparator(a, b) * direction;
  };
  const compare = (a: typeof animaux[number], b: typeof animaux[number], sort: string) => {
    const direction = sort.endsWith("_desc") ? -1 : 1;
    const field = sort.replace(/_(asc|desc)$/, "");
    if (field === "numero") return a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true }) * direction;
    if (field === "nom") return compareNullable(a.nobovi, b.nobovi, direction, (x, y) => x.localeCompare(y, "fr"));
    if (field === "sexe") return a.sexbov.localeCompare(b.sexbov, "fr") * direction;
    if (field === "categorie") return (categoryRank(a) - categoryRank(b)) * direction;
    if (field === "age") return (b.danais.getTime() - a.danais.getTime()) * direction;
    if (field === "velage") return compareNullable(a.velagesVache[0]?.date?.getTime(), b.velagesVache[0]?.date?.getTime(), direction, (x, y) => x - y);
    if (field === "repro") return compareNullable(dueDate(a), dueDate(b), direction, (x, y) => x - y);
    if (field === "veau") return compareNullable(calfNumber(a), calfNumber(b), direction, (x, y) => x.localeCompare(y, "fr", { numeric: true }));
    return 0;
  };
  animaux.sort((a, b) =>
    compare(a, b, primarySort)
    || (secondarySort ? compare(a, b, secondarySort) : 0)
    || a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true })
  );

  return {
    animaux,
    heiferEntryAgeMonths,
    total: animaux.length,
    groupes,
    postCalvingRestDays: reproductionConfig?.reproReposObjectifJours ?? 60,
    weaningThresholdMonths: Math.max(1, Math.round(reproductionConfig?.tarissementVeauAgeMois ?? 6)),
  };
}

export default async function TroupeauPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const sexe = params.sexe;
  const q = params.q;
  const categorie = params.categorie;
  const tarie = params.tarie;
  const repro = params.repro;
  const sanitaire = params.sanitaire;
  const sevrage = params.sevrage;
  const groupe = params.groupe;
  const tri = params.tri;
  const tri2 = params.multi === "1" && /^(numero|nom|age|sexe|categorie|repro|velage|veau)_(asc|desc)$/.test(params.tri2 ?? "") ? params.tri2 : undefined;
  const showForm = params.nouveau === "1";
  const autoPrint = params.print === "1";

  const { animaux, total, groupes, postCalvingRestDays, weaningThresholdMonths, heiferEntryAgeMonths } = await getAnimaux({
    sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe, tri, tri2, multi: params.multi,
  });

  // Velles à vendre rapidement : categorie = "VELLE", statut ACTIF, âge entre 351 et 365 jours
  const today = new Date();
  const dateMin = new Date(today); dateMin.setDate(dateMin.getDate() - 365);
  const dateMax = new Date(today); dateMax.setDate(dateMax.getDate() - 351);
  const vellesUrgentes = await prisma.animal.findMany({
    where: {
      statut: "ACTIF",
      categorie: "VELLE",
      danais: { gte: dateMin, lte: dateMax },
    },
    select: { nutrav: true, nobovi: true, danais: true },
    orderBy: { danais: "asc" },
  });

  const tableauAnimaux = animaux.map<AnimalRow>((animal) => {
    const dernierVelage = animal.velagesVache[0];
    const manual = effectiveManualReproduction(animal.reproductionEtatManuel, animal.reproductionEtatModifieAt, dernierVelage?.date ?? null);
    const reproductionSummary = getCurrentReproductionSummary(
      animal.saillies,
      dernierVelage?.date ?? null,
      today,
    );
    const currentBreeding = getCurrentCycleBreeding(
      animal.saillies,
      dernierVelage?.date ?? null,
    );
    const activeCalves = new Map<string, { nutrav: string; href: string | null; toWean: boolean; birthDate: string | null }>();
    const isDueForWeaning = (birthDate: Date | null | undefined) =>
      birthDate ? classifyWeaningWindow(birthDate, weaningThresholdMonths, today).window === "NOW" : false;

    if (!animal.tarieFaite && dernierVelage?.veau?.statut === "ACTIF" && dernierVelage.veau.sortie?.type !== "MORT" && !dernierVelage.veau.sevreFait) {
      activeCalves.set(dernierVelage.veau.nutrav, {
        nutrav: dernierVelage.veau.nutrav,
        href: `/troupeau/${dernierVelage.veau.nutrav}`,
        toWean: isDueForWeaning(dernierVelage.veau.danais),
        birthDate: dernierVelage.veau.danais?.toISOString() ?? null,
      });
    }
    if (!animal.tarieFaite) {
      for (const detail of dernierVelage?.veauxDetails ?? []) {
        const nutrav = detail.animal?.nutrav ?? detail.nutrav;
        const actif = !["MORT_NE", "MORT"].includes(detail.statut)
          && (!detail.animal || (detail.animal.statut === "ACTIF" && detail.animal.sortie?.type !== "MORT" && !detail.animal.sevreFait));
        if (nutrav && actif) {
          activeCalves.set(nutrav, {
            nutrav,
            href: detail.animal ? `/troupeau/${detail.animal.nutrav}` : null,
            toWean: isDueForWeaning(detail.animal?.danais),
            birthDate: detail.animal?.danais?.toISOString() ?? null,
          });
        }
      }
    }

    const bull = animal.velageVeau?.gestation?.saillie?.taureau;
    return {
      id: animal.id,
      nutrav: animal.nutrav,
      nobovi: animal.nobovi,
      statut: animal.statut,
      danais: animal.danais.toISOString(),
      sexbov: animal.sexbov,
      estGenisse: animal.estGenisse,
      reproEligible:eligibleForReproduction({sexbov:animal.sexbov,danais:animal.danais,referenceDate:animal.sortie?.date??null,hasReproductionHistory:animal.saillies.length>0||animal.velagesVache.length>0,manualEcho:animal.aEchographier||animal.demandesEchographie.some(r=>r.origine==="MANUELLE")},heiferEntryAgeMonths,today)&&animal.categorie!=="ENGRAISSEMENT",
      aEchographier: belongsToEchoActionList({
        aEchographier: animal.aEchographier,
        reproductionEtatManuel: manual,
        demandesEchographie: animal.demandesEchographie,
      }),
      reproductionEtatManuel: manual as AnimalRow["reproductionEtatManuel"],
      reproductionEtatPrecedent: (manual === null ? null : animal.reproductionEtatPrecedent) as AnimalRow["reproductionEtatPrecedent"],
      categorie: animal.categorie,
      groupeNom: animal.groupe?.nom ?? null,
      saillieDate: currentBreeding?.date.toISOString() ?? null,
      gestationEtat: currentBreeding?.gestation?.etat ?? null,
      gestationVelagePrevue: currentBreeding && currentBreeding.gestation?.etat !== "ROUGE" && animal.reproductionEtatManuel !== "ROUGE" ? (currentBreeding.gestation?.dateVelagePrevue ?? addDays(currentBreeding.date, 283)).toISOString() : null,
      velageDate: dernierVelage?.date.toISOString() ?? null,
      dernierVeauMortNe: Boolean(dernierVelage?.veauxDetails?.some((detail) => detail.statut === "MORT_NE")),
      dernierVeauMort: Boolean(dernierVelage && (dernierVelage.veau?.sortie?.type === "MORT" || dernierVelage.veau?.statut === "MORT" || dernierVelage.veauxDetails.some((detail) => detail.statut === "MORT" || detail.animal?.sortie?.type === "MORT" || detail.animal?.statut === "MORT"))),
      gestationTermineeParVelage: Boolean(dernierVelage && !currentBreeding),
      reproductionSummary: {
        lastCalvingDate: reproductionSummary.lastCalving?.toISOString() ?? null,
        daysSinceLastCalving: reproductionSummary.daysSinceLastCalving,
        lastEchoDate: reproductionSummary.lastEcho?.date.toISOString() ?? null,
        lastEchoResult: reproductionSummary.lastEcho?.result ?? null,
        lastAttemptDate: reproductionSummary.lastAttempt?.date.toISOString() ?? null,
        lastAttemptType: reproductionSummary.lastAttempt?.type ?? null,
        daysSinceLastAttempt: reproductionSummary.lastAttempt?.daysSince ?? null,
      },
      mereNutrav: animal.mere?.nutrav ?? animal.velageVeau?.vache?.nutrav ?? animal.mereTravailManuel ?? (animal.numeip ? animal.numeip.slice(-4) : animal.mereNationalManuel?.slice(-4)) ?? null,
      mereLieeNutrav: animal.mere?.nutrav ?? animal.velageVeau?.vache?.nutrav ?? null,
      mereNom: animal.mere?.nobovi ?? animal.velageVeau?.vache?.nobovi ?? animal.nomeip ?? animal.mereNomManuel ?? null,
      pereNom: animal.taureau?.nopere ?? bull?.nopere ?? animal.velageVeau?.pereNom ?? animal.pereNomManuel ?? null,
      pereNumero: animal.pereTravailManuel ?? workNumberFromHistoricalNational(animal.taureau?.nupere ?? bull?.nupere ?? animal.velageVeau?.pereNunati ?? animal.pereNationalManuel) ?? null,
      sevreFait: animal.sevreFait,
      activeCalves: [...activeCalves.values()],
      dernierPoids: animal.pesees[0]?.poids ?? null,
      dernierePeseeDate: animal.pesees[0]?.date.toISOString() ?? null,
      enAttente: animal.traitements.some((t) => getAttenteInfoForTraitement(t).enAttente || delaisInconnus(t).viande),
    };
  });

  return (
    <div className="p-4 space-y-4 max-w-6xl mx-auto pb-24">
      <TroupeauScrollRestorer />
      <TroupeauTabs />
      <div className="flex items-center gap-3 mt-2">
<div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold text-gray-800">Animaux</h2>
          <p className="truncate text-xs text-gray-500">Consulter et rechercher tout le troupeau</p>
        </div>
        <MoreMenu
          printHref={`/troupeau?${new URLSearchParams(
            Object.fromEntries(
              Object.entries({ sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe, tri, tri2, print: "1" })
                .filter(([, v]) => v !== undefined && v !== null) as [string, string][]
            )
          ).toString()}`}
        />
        {!showForm && (
          <Link
            href="/troupeau?nouveau=1"
            className="flex items-center gap-1.5 bg-green-700 text-white text-sm font-medium px-3 py-2 rounded-lg shadow"
          >
            <Plus size={16} />
            <span className="hidden sm:inline">Ajouter</span>
          </Link>
        )}
      </div>

      <Link href="/troupeau/performances-maternelles" prefetch={false} className="print:hidden flex min-h-10 items-center gap-2 rounded-xl bg-[#edf4ee] px-3 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-100"><TrendingUp size={18}/><span className="flex-1">Bilan comparatif des mères</span><ChevronRight size={16}/></Link>
      {showForm && <NouvelAnimalForm />}

      {/* 🚨 Alerte velles bientôt 1 an — très visible */}
      {vellesUrgentes.length > 0 && (
        <div className="bg-red-600 text-white rounded-xl p-4 shadow-lg space-y-3 animate-pulse-once border-2 border-red-400">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <p className="font-bold text-base leading-tight">
                {vellesUrgentes.length} velle{vellesUrgentes.length > 1 ? "s" : ""} à vendre RAPIDEMENT
              </p>
              <p className="text-red-200 text-xs mt-0.5">Bientôt 1 an — le marchand peut refuser au-delà</p>
            </div>
          </div>
          <div className="space-y-1.5">
            {vellesUrgentes.map((v) => {
              const agejours = Math.floor((today.getTime() - v.danais.getTime()) / (1000 * 60 * 60 * 24));
              const joursRestants = 365 - agejours;
              return (
                <Link
                  key={v.nutrav}
                  href={`/troupeau/${v.nutrav}`}
                  className="flex items-center justify-between bg-red-700 hover:bg-red-800 rounded-lg px-3 py-2 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold bg-white text-red-700 px-1.5 py-0.5 rounded text-xs">{v.nutrav}</span>
                    <span className="text-sm font-medium">{v.nobovi ?? "Sans nom"}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-red-200">{agejours} j</span>
                    <span className="ml-2 text-xs font-bold bg-red-500 px-2 py-0.5 rounded-full">
                      {joursRestants > 0 ? `J-${joursRestants}` : "URGENT"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <TroupeauFilters
        total={total}
        groups={groupes.map((item) => ({ id: item.id, nom: item.nom }))}
        params={{ sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe, tri }}
      />

      {autoPrint && <TroupeauAutoPrint />}

      {/* Tableau sur ordinateur */}
      <div className="hidden md:block print:block">
        <Suspense fallback={<div className="bg-white rounded-xl shadow p-8 text-center text-gray-400 text-sm">Chargement…</div>}>
          <TroupeauTableau
            postCalvingRestDays={postCalvingRestDays}
            animaux={tableauAnimaux}
          />
        </Suspense>
      </div>

      {/* Cartes sur téléphone */}
      <div className="md:hidden">
        <TroupeauMobileList animaux={tableauAnimaux} postCalvingRestDays={postCalvingRestDays} />
      </div>

    </div>
  );
}
