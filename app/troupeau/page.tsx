import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, Timer } from "lucide-react";
import { getAttenteInfoForTraitement, delaisInconnus } from "@/lib/withdrawal";
import { Suspense } from "react";
import NouvelAnimalForm from "./NouvelAnimalForm";
import TroupeauScrollRestorer from "./TroupeauScrollRestorer";
import TroupeauTableau, { type AnimalRow } from "./TroupeauTableau";
import TroupeauAutoPrint from "./TroupeauAutoPrint";
import TroupeauMobileList from "./TroupeauMobileList";
import TroupeauCockpit from "./TroupeauCockpit";
import { deploymentEnvironment } from "@/lib/database-guard";
import MoreMenu from "./MoreMenu";
import TroupeauTabs from "@/components/TroupeauTabs";
import { syncAutomaticEchoRequests } from "@/lib/echo-requests";
import TroupeauFilters from "./TroupeauFilters";
import TroupeauResume from "./TroupeauResume";
import { compterFacettes, FACETTES_REPRO, type FacetteRepro } from "@/lib/troupeau-visuel";
import { getCategorie, POST_CALVING_REST_DAYS } from "@/lib/utils";
import { correspondAuFiltreRepro, getSuiviReproductionTroupeau, TROUPEAU_REPRO_SELECT } from "@/lib/troupeau-reproduction";
import { getCurrentReproductionSummary } from "@/lib/current-reproduction-summary";
import { classifyWeaningWindow } from "@/lib/weaning-dry-off";
import { workNumberFromHistoricalNational } from "@/lib/animal-genealogy";
import {
  buildTroupeauWhere,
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

async function getAnimaux(params: TroupeauFilterParams & { tri2?: string; multi?: string }, now: Date) {
  await syncAutomaticEchoRequests();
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
        ...TROUPEAU_REPRO_SELECT,
        groupe: { select: { id: true, nom: true, couleur: true } },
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
      select: { reproReposObjectifJours: true, tarissementVeauAgeMois: true },
    }).catch(() => null),
  ]);

  const postCalvingRestDays = reproductionConfig?.reproReposObjectifJours ?? POST_CALVING_REST_DAYS;
  const animaux = filtrerAnimauxParCriteresLocaux(animauxNonFiltres, filters, now)
    .map((animal) => ({ ...animal, suivi: getSuiviReproductionTroupeau(animal, now, postCalvingRestDays) }))
    .filter(({ suivi }) => correspondAuFiltreRepro(suivi, filters.repro));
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
    if (field === "repro") return compareNullable(a.suivi.terme?.getTime(), b.suivi.terme?.getTime(), direction, (x, y) => x - y);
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
    total: animaux.length,
    groupes,
    postCalvingRestDays,
    weaningThresholdMonths: Math.max(1, Math.round(reproductionConfig?.tarissementVeauAgeMois ?? 6)),
  };
}

const FACETTE_SELECT = {
  id: true, sexbov: true, danais: true, estGenisse: true, categorie: true, sevreFait: true,
  ...TROUPEAU_REPRO_SELECT,
  velagesVache: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
} as const;

async function getFacettes(params: TroupeauFilterParams, now: Date, postCalvingRestDays: number) {
  const filters = normalizeTroupeauFilters(params);
  const [base, sante] = await Promise.all([
    prisma.animal.findMany({ where: buildTroupeauWhere({ ...filters, categorie: undefined, sexe: undefined }), select: FACETTE_SELECT }),
    prisma.animal.findMany({ where: buildTroupeauWhere({ ...filters, sanitaire: "PROBLEME" }), select: FACETTE_SELECT }),
  ]);
  const avecSuivi = base.map((animal) => ({ ...animal, suivi: getSuiviReproductionTroupeau(animal, now, postCalvingRestDays) }));
  const dansSexe = avecSuivi.filter((animal) => !filters.sexe || animal.sexbov === filters.sexe);
  return compterFacettes({
    sansCategorie: avecSuivi.filter(({ suivi }) => correspondAuFiltreRepro(suivi, filters.repro)),
    vue: dansSexe.filter(({ suivi }) => correspondAuFiltreRepro(suivi, filters.repro)),
    parRepro: Object.fromEntries(FACETTES_REPRO.map((valeur) => [
      valeur, dansSexe.filter(({ suivi }) => correspondAuFiltreRepro(suivi, valeur)),
    ])) as Record<FacetteRepro, typeof dansSexe>,
    sante: sante.filter((animal) => correspondAuFiltreRepro(getSuiviReproductionTroupeau(animal, now, postCalvingRestDays), filters.repro)),
  }, { categorie: filters.categorie, sevrage: filters.sevrage }, now);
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
  const today = new Date();

  const { animaux, total, groupes, postCalvingRestDays, weaningThresholdMonths } = await getAnimaux({
    sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe, tri, tri2, multi: params.multi,
  }, today);

  const facettes = await getFacettes({ sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe }, today, postCalvingRestDays);

  // Velles à vendre rapidement : categorie = "VELLE", statut ACTIF, âge entre 351 et 365 jours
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
    const reproductionSummary = getCurrentReproductionSummary(
      animal.saillies,
      dernierVelage?.date ?? null,
      today,
      animal.demandesEchographie,
    );
    const { saillie, terme, etat, joursAvantTerme, aEchographier } = animal.suivi;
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
      aEchographier,
      categorie: animal.categorie,
      groupeNom: animal.groupe?.nom ?? null,
      saillieDate: saillie?.date.toISOString() ?? null,
      gestationEtat: saillie?.gestation?.etat ?? null,
      gestationVelagePrevue: terme?.toISOString() ?? null,
      reproductionEtat: etat,
      joursAvantTerme,
      velageDate: dernierVelage?.date.toISOString() ?? null,
      dernierVeauMortNe: Boolean(dernierVelage?.veauxDetails?.some((detail) => detail.statut === "MORT_NE")),
      dernierVeauMort: Boolean(dernierVelage && (dernierVelage.veau?.sortie?.type === "MORT" || dernierVelage.veau?.statut === "MORT" || dernierVelage.veauxDetails.some((detail) => detail.statut === "MORT" || detail.animal?.sortie?.type === "MORT" || detail.animal?.statut === "MORT"))),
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
      tarieFaite: animal.tarieFaite,
      activeCalves: [...activeCalves.values()],
      dernierPoids: animal.pesees[0]?.poids ?? null,
      dernierePeseeDate: animal.pesees[0]?.date.toISOString() ?? null,
      enAttente: animal.traitements.some((t) => getAttenteInfoForTraitement(t).enAttente || delaisInconnus(t).viande),
    };
  });

  return (
    <div className="px-3 py-2 space-y-2 max-w-none mx-auto pb-24">
      <TroupeauScrollRestorer />
      <TroupeauTabs />
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold text-gray-800">Animaux</h2>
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

      {showForm && <NouvelAnimalForm />}

      <TroupeauResume
        total={total}
        facettes={facettes}
        filtres={normalizeTroupeauFilters({ sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe })}
      />

      {/* Velles bientôt à 1 an : à vendre avant que le marchand ne les refuse. */}
      {vellesUrgentes.length > 0 && (
        <details className="rounded-lg border border-amber-200 border-l-4 border-l-amber-600 bg-amber-50 px-3 py-2 print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
              <Timer size={16} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-amber-900">
                {vellesUrgentes.length} velle{vellesUrgentes.length > 1 ? "s" : ""} à vendre bientôt
              </h3>
              <p className="text-xs text-amber-800">Avant un an · première échéance J-{Math.max(0, 365 - Math.floor((today.getTime() - vellesUrgentes[0].danais.getTime()) / 86400000))}</p>
            </div><span className="ml-auto text-xs font-semibold text-amber-800">Voir les velles ▾</span>
          </summary>
          <ul className="mt-2 flex flex-wrap gap-2">
            {vellesUrgentes.map((v) => {
              const agejours = Math.floor((today.getTime() - v.danais.getTime()) / (1000 * 60 * 60 * 24));
              const joursRestants = 365 - agejours;
              return (
                <li key={v.nutrav}>
                  <Link
                    href={`/troupeau/${v.nutrav}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm shadow-sm ring-1 ring-amber-200 transition hover:ring-amber-400"
                  >
                    <span className="font-mono font-bold text-gray-900">{v.nutrav}</span>
                    <span className="text-gray-700">{v.nobovi ?? "Sans nom"}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold tabular-nums text-amber-900">
                      {joursRestants > 0 ? `J-${joursRestants}` : "Aujourd’hui"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <TroupeauFilters
        total={total}
        groups={groupes.map((item) => ({ id: item.id, nom: item.nom }))}
        params={{ sexe, q, categorie, tarie, repro, sanitaire, sevrage, groupe, tri }}
      />

      {autoPrint && <TroupeauAutoPrint />}

      {/* Le cockpit est proposé directement dans le LAB, sur mobile et ordinateur. */}
      <div className="hidden md:block print:block">
        <Suspense fallback={<div className="bg-white rounded-xl shadow p-8 text-center text-gray-400 text-sm">Chargement…</div>}>
          <TroupeauTableau
            animaux={tableauAnimaux}
          />
        </Suspense>
      </div>

      {/* Cartes sur téléphone */}
      <div className="md:hidden print:hidden">
        {deploymentEnvironment(process.env) === "lab"
          ? <TroupeauCockpit animaux={tableauAnimaux} />
          : <TroupeauMobileList animaux={tableauAnimaux} />}
      </div>

    </div>
  );
}
