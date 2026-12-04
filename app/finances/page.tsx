export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { TrendingUp, Package, Euro, Plus, BarChart2 } from "lucide-react";
import EconomyYearSelector from "./EconomyYearSelector";
import SortieForm from "./SortieForm";
import TicketsVente from "./TicketsVente";
import PrixGroupes from "./PrixGroupes";
import { missingPriceMode } from "@/lib/grouped-sale";
import { groupSaleTickets } from "@/lib/sale-tickets";
import AnnulerSortieButton from "./AnnulerSortieButton";
import EditSortieDrawer from "./EditSortieDrawer";
import CoutAlimentation from "./CoutAlimentation";
import FinancesTabs from "./FinancesTabs";
import PerformancesOverview from "./PerformancesOverview";

function formatEuro(val: number | null | undefined) {
  if (val == null) return "—";
  return val.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

function formatPoids(val: number | null | undefined) {
  if (val == null) return "—";
  return `${val.toFixed(0)} kg`;
}

function estVeauHistorique(typeAnimal: string) {
  return ["veau", "veaux"].includes(typeAnimal.trim().toLowerCase());
}

function estVacheHistorique(typeAnimal: string) {
  return typeAnimal.trim().toLowerCase().startsWith("vache");
}

async function getFinancesData(annee: number) {
  const debut = new Date(`${annee}-01-01`);
  const fin = new Date(`${annee + 1}-01-01`);

  const [sorties, ventesHistoriques] = await Promise.all([
    prisma.sortie.findMany({
      where: { date: { gte: debut, lt: fin } },
      include: {
        animal: {
          select: { nutrav: true, nobovi: true, sexbov: true, danais: true, estGenisse: true, categorie: true, velageVeau: { select: { id: true } } },
        },
      },
      orderBy: { date: "desc" },
    }),
    prisma.venteHistorique.findMany({
      where: { annee },
      orderBy: { date: "desc" },
    }),
  ]);

  const ventesElevage = sorties.filter((s) => s.type === "ELEVAGE");
  const ventesBoucherie = sorties.filter((s) => s.type === "BOUCHERIE");
  const morts = sorties.filter((s) => s.type === "MORT");
  const engraissements = sorties.filter((s) => s.type === "ENGRAISSEMENT");

  const clesSorties = new Set(
    sorties.map((s) => `${s.animal.nutrav}|${s.date.toISOString().slice(0, 10)}`)
  );
  const ventesHistoriquesUniques = ventesHistoriques.filter(
    (v) => !v.nutrav || !clesSorties.has(`${v.nutrav}|${v.date.toISOString().slice(0, 10)}`)
  );
  const veauxHistoriques = ventesHistoriquesUniques.filter((v) => v.typeVente !== "mort" && estVeauHistorique(v.typeAnimal));
  const vachesHistoriques = ventesHistoriquesUniques.filter((v) => v.typeVente !== "mort" && estVacheHistorique(v.typeAnimal));
  const ventesHistoriquesFinancieres = ventesHistoriquesUniques.filter((v) => v.typeVente !== "mort");

  const caVeaux = ventesElevage
    .filter((s) => s.animal.velageVeau !== null)
    .reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0)
    + veauxHistoriques.reduce((sum, v) => sum + (v.total ?? 0), 0);

  const caVaches = [
    ...ventesElevage.filter((s) => s.animal.velageVeau === null),
    ...ventesBoucherie,
  ].reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0)
    + vachesHistoriques.reduce((sum, v) => sum + (v.total ?? 0), 0);

  const caTotal = caVeaux + caVaches;

  const veauxVendus = ventesElevage.filter((s) => s.animal.velageVeau !== null);
  const veauxVendusCount = veauxVendus.length + veauxHistoriques.length;
  // Moyenne en poids VIF uniquement : jamais de poids carcasse et jamais de zéro
  // implicite pour les animaux dont le poids de vente est inconnu.
  const poidsVeauxConnus = [
    ...veauxVendus.map((s) => s.poidsVifVente ?? s.poidsVif ?? (s.modeVente !== "CARCASSE" ? s.poids : null)),
    ...veauxHistoriques.map((v) => v.poidsVif),
  ].filter((poids): poids is number => typeof poids === "number" && Number.isFinite(poids) && poids > 0);
  const poidsMoyenVeau = poidsVeauxConnus.length > 0
    ? poidsVeauxConnus.reduce((total, poids) => total + poids, 0) / poidsVeauxConnus.length
    : null;
  const prixMoyenVeau = veauxVendusCount > 0 ? caVeaux / veauxVendusCount : null;

  const vachesBoucherie = ventesBoucherie;
  const vachesBoucherieCount = vachesBoucherie.length + vachesHistoriques.length;
  const poidsCarcasseTotal = vachesBoucherie.reduce((sum, s) => sum + (s.poids ?? 0), 0)
    + vachesHistoriques.reduce((sum, v) => sum + (v.poidsCarc ?? v.poidsVif ?? 0), 0);
  const poidsMoyenCarcasse =
    vachesBoucherieCount > 0 ? poidsCarcasseTotal / vachesBoucherieCount : null;
  const prixMoyenVache = vachesBoucherieCount > 0 ? caVaches / vachesBoucherieCount : null;

  // Monthly CA distribution
  const MOIS_COURTS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
  const monthlyCA = MOIS_COURTS.map((label, i) => {
    const monthSorties = sorties.filter((s) => new Date(s.date).getMonth() === i);
    const monthHistoriques = ventesHistoriquesFinancieres.filter((v) => new Date(v.date).getMonth() === i);
    return {
      label,
      ca: monthSorties.reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0)
        + monthHistoriques.reduce((sum, v) => sum + (v.total ?? 0), 0),
      count: monthSorties.length + monthHistoriques.length,
    };
  });
  const maxMonthlyCA = Math.max(...monthlyCA.map((m) => m.ca), 1);

  // Top buyers
  const buyerMap = new Map<string, { name: string; count: number; total: number }>();
  const buyerKey = (name: string) => name.trim().replace(/\s+/g, " ").normalize("NFC").toLocaleLowerCase("fr");
  for (const s of sorties) {
    if (s.acheteur) {
      const existing = buyerMap.get(buyerKey(s.acheteur)) ?? { name: s.acheteur.trim(), count: 0, total: 0 };
      buyerMap.set(buyerKey(s.acheteur), {
        name: existing.name,
        count: existing.count + 1,
        total: existing.total + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0),
      });
    }
  }
  for (const v of ventesHistoriquesFinancieres) {
    if (v.acheteur) {
      const existing = buyerMap.get(buyerKey(v.acheteur)) ?? { name: v.acheteur.trim(), count: 0, total: 0 };
      buyerMap.set(buyerKey(v.acheteur), {
        name: existing.name,
        count: existing.count + 1,
        total: existing.total + (v.total ?? 0),
      });
    }
  }
  const topBuyers = [...buyerMap.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
    .map(([, stats]) => stats);

  // CA by animal category
  const caVeauxVif = ventesElevage
    .filter((s) => s.animal.velageVeau !== null)
    .reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0)
    + veauxHistoriques.reduce((sum, v) => sum + (v.total ?? 0), 0);
  const caGenisses = ventesElevage
    .filter((s) => s.animal.velageVeau === null && s.animal.estGenisse)
    .reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0);
  const caVachesBoucherie = ventesBoucherie
    .reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0)
    + vachesHistoriques.reduce((sum, v) => sum + (v.total ?? 0), 0);
  const caVachesElevage = ventesElevage
    .filter((s) => s.animal.velageVeau === null && !s.animal.estGenisse && s.animal.sexbov === "F")
    .reduce((sum, s) => sum + (s.prixDefinitifHT ?? s.prixPrevuHT ?? 0), 0);

  // Statistiques mortalité — toutes années confondues pour le taux de troupeau
  const allTimeTotal = await prisma.animal.count();
  const allTimeMorts = await prisma.sortie.count({ where: { type: "MORT" } });
  const tauxMortalite = allTimeTotal > 0 ? (allTimeMorts / allTimeTotal) * 100 : 0;

  // Répartition par cause pour l'année sélectionnée
  const mortsAvecCause = morts.filter((s) => s.causeMortalite);
  const causeMap = new Map<string, number>();
  for (const m of mortsAvecCause) {
    const cause = m.causeMortalite!;
    causeMap.set(cause, (causeMap.get(cause) ?? 0) + 1);
  }
  const statsParCause = [...causeMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cause, count]) => ({
      cause,
      count,
      pct: mortsAvecCause.length > 0 ? Math.round((count / mortsAvecCause.length) * 100) : 0,
    }));

  return {
    sorties,
    ventesHistoriques: ventesHistoriquesUniques,
    caVeaux,
    caVaches,
    caTotal,
    ventesElevageCount: ventesElevage.length + veauxHistoriques.length,
    ventesBoucherieCount: vachesBoucherieCount,
    mortsCount: morts.length,
    engraissementsCount: engraissements.length,
    poidsMoyenVeau,
    veauxAvecPoidsCount: poidsVeauxConnus.length,
    prixMoyenVeau,
    poidsMoyenCarcasse,
    prixMoyenVache,
    veauxVendusCount,
    monthlyCA,
    maxMonthlyCA,
    topBuyers,
    caVeauxVif,
    caGenisses,
    caVachesBoucherie,
    caVachesElevage,
    tauxMortalite,
    allTimeMorts,
    statsParCause,
    mortsAnneeSansProbleme: morts.length - mortsAvecCause.length,
  };
}

async function getAnimauxActifs() {
  return prisma.animal.findMany({
    where: { statut: "ACTIF" },
    select: { id: true, nutrav: true, nobovi: true, sexbov: true, categorie: true },
    orderBy: { nutrav: "asc" },
  });
}

interface PageProps {
  searchParams: Promise<{ annee?: string; nouvelle?: string; onglet?: string; animal?: string }>;
}

const ANNEE_COURANTE = new Date().getFullYear();

export default async function FinancesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  if (sp.onglet === "performances") return <PerformancesOverview />;

  const annee = sp.annee ? parseInt(sp.annee) : ANNEE_COURANTE;
  const groupSale = sp.nouvelle === "groupe";
  const mortality = sp.nouvelle === "mort";
  const chooseExit = sp.nouvelle === "choix";
  const showForm = sp.nouvelle === "1" || groupSale || mortality;

  const [data, animaux] = await Promise.all([
    getFinancesData(annee),
    showForm ? getAnimauxActifs() : Promise.resolve([]),
  ]);

  const typeLabel: Record<string, string> = {
    MORT: "Mort",
    ELEVAGE: "Vente vif",
    BOUCHERIE: "Boucherie",
    ENGRAISSEMENT: "Engraissement",
  };

  const typeBadge: Record<string, string> = {
    MORT: "bg-gray-100 text-gray-600",
    ELEVAGE: "bg-green-100 text-green-700",
    BOUCHERIE: "bg-orange-100 text-orange-700",
    ENGRAISSEMENT: "bg-blue-100 text-blue-700",
  };

  return (
    <div className="p-4 space-y-4 max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <h2 className="text-xl font-bold text-gray-800 flex-1">Finances</h2>
        {!showForm && !chooseExit && (
          <Link href={`/finances?annee=${annee}&nouvelle=choix`} className="flex min-h-11 items-center gap-1.5 bg-green-700 text-white text-sm font-medium px-3 py-2 rounded-lg shadow">
            <Plus size={16} /> Enregistrer une sortie
          </Link>
        )}
      </div>

      {chooseExit && <section className="space-y-3 rounded-xl border bg-white p-4" aria-labelledby="titre-sortie">
        <div className="flex items-center justify-between gap-2"><h3 id="titre-sortie" className="font-bold">Enregistrer une sortie</h3><Link href={`/finances?annee=${annee}`} className="text-sm underline">Annuler</Link></div>
        <Link href={`/finances?annee=${annee}&nouvelle=groupe`} className="block rounded-lg border border-green-200 p-3 hover:bg-green-50"><strong className="block text-green-800">Vente →</strong><span className="text-sm text-gray-600">Un ou plusieurs animaux, poids, prix et ticket de vente.</span></Link>
        <Link href={`/finances?annee=${annee}&nouvelle=mort`} className="block rounded-lg border border-gray-200 p-3 hover:bg-gray-50"><strong className="block text-gray-800">Mortalité →</strong><span className="text-sm text-gray-600">Animal, date, cause du décès et observations.</span></Link>
      </section>}
      <FinancesTabs active="economie" />

      <div className="flex items-end gap-2">
        <EconomyYearSelector
          value={annee}
          years={Array.from({ length: 12 }, (_, index) => ANNEE_COURANTE + 1 - index)}
        />
        <Link
          href="/finances/stats"
          className="min-h-11 flex items-center gap-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg shadow-sm hover:bg-gray-50"
        >
          <BarChart2 size={17} />
          <span className="hidden sm:inline">Analyse pluriannuelle</span>
          <span className="sm:hidden">Analyse</span>
        </Link>
      </div>

      <TicketsVente key={annee} tickets={groupSaleTickets(data.sorties)} />


      {/* Formulaire nouvelle sortie */}
      {showForm && <SortieForm
        key={groupSale ? "groupe" : mortality ? "mort" : "simple"}
        animaux={animaux}
        annee={annee}
        initialAnimalId={sp.animal}
        initialNature={mortality ? "MORT" : "VENTE"}
        initialAnimalIds={groupSale ? [] : undefined}
      />}

      {/* CA Total */}
      <div
        data-layout-section="chiffre-affaires"
        data-layout-label="Chiffre d’affaires"
        className="bg-gradient-to-br from-green-700 to-green-800 rounded-xl shadow p-4 text-white"
      >
        <div className="flex items-center gap-2 mb-1">
          <Euro size={18} />
          <span className="text-sm font-medium opacity-90">Chiffre d&apos;affaires renseigné {annee}</span>
        </div>
        <div className="text-3xl font-bold">{formatEuro(data.caTotal)}</div>
        <p className="mt-1 text-xs text-white/90">Montants connus, définitifs ou prévus ; les ventes sans montant ne sont pas incluses.</p>
        <div className="flex gap-4 mt-3 text-sm opacity-80">
          <div>
            <div className="font-semibold text-white">{formatEuro(data.caVeaux)}</div>
            <div>Veaux</div>
          </div>
          <div className="w-px bg-white/30" />
          <div>
            <div className="font-semibold text-white">{formatEuro(data.caVaches)}</div>
            <div>Vaches / boucherie</div>
          </div>
        </div>
      </div>

      <Link href="/lab/strategie-vente" className="block rounded-xl border border-gray-200 bg-white p-3 font-semibold text-green-800">Stratégie de vente des veaux →</Link>
      <details className="rounded-xl border bg-white p-3"><summary className="cursor-pointer font-semibold text-gray-800">Coût de l’alimentation</summary><div className="mt-3"><CoutAlimentation /></div></details>
      <details className="rounded-xl border bg-white p-3"><summary className="cursor-pointer font-semibold text-gray-800">Statistiques des ventes et sorties</summary><div className="mt-3 space-y-3">
      {/* Stats par catégorie */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-xl shadow p-3">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={16} className="text-green-600" />
            <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Ventes vif</span>
          </div>
          <div className="text-2xl font-bold text-gray-800">{data.ventesElevageCount}</div>
          <div className="text-xs text-gray-500 mt-0.5">animaux</div>
          {data.poidsMoyenVeau && (
            <div className="text-xs text-gray-400 mt-1">
              Poids vif moy. {formatPoids(data.poidsMoyenVeau)} · {data.veauxAvecPoidsCount} veaux pesés
            </div>
          )}
          {data.prixMoyenVeau && (
            <div className="text-xs text-green-600 font-medium mt-0.5">
              Moy. {formatEuro(data.prixMoyenVeau)}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow p-3">
          <div className="flex items-center gap-2 mb-2">
            <Package size={16} className="text-orange-600" />
            <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Boucherie</span>
          </div>
          <div className="text-2xl font-bold text-gray-800">{data.ventesBoucherieCount}</div>
          <div className="text-xs text-gray-500 mt-0.5">vaches</div>
          {data.poidsMoyenCarcasse && (
            <div className="text-xs text-gray-400 mt-1">
              Carcasse moy. {formatPoids(data.poidsMoyenCarcasse)}
            </div>
          )}
          {data.prixMoyenVache && (
            <div className="text-xs text-orange-600 font-medium mt-0.5">
              Moy. {formatEuro(data.prixMoyenVache)}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow p-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-base">💀</span>
            <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Morts</span>
          </div>
          <div className="text-2xl font-bold text-gray-400">{data.mortsCount}</div>
          <div className="text-xs text-gray-500 mt-0.5">animaux</div>
        </div>

        <div className="bg-white rounded-xl shadow p-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-base">🐄</span>
            <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Engraissement</span>
          </div>
          <div className="text-2xl font-bold text-blue-600">{data.engraissementsCount}</div>
          <div className="text-xs text-gray-500 mt-0.5">en cours</div>
        </div>
      </div>

      {/* Répartition mensuelle */}
      {data.sorties.length > 0 && (
        <div className="bg-white rounded-xl shadow p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Répartition mensuelle {annee}</h3>
          <div className="space-y-2">
            {data.monthlyCA.filter((m) => m.ca > 0).map((m) => (
              <div key={m.label} className="flex items-center gap-2">
                <span className="text-xs text-gray-500 w-8 shrink-0">{m.label}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-green-500 h-2.5 rounded-full"
                    style={{ width: `${(m.ca / data.maxMonthlyCA) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-gray-700 w-24 text-right shrink-0">
                  {formatEuro(m.ca)}
                </span>
                <span className="text-xs text-gray-400 w-10 text-right shrink-0">×{m.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top acheteurs */}
      {data.topBuyers.length > 0 && (
        <div className="bg-white rounded-xl shadow p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Top acheteurs {annee}</h3>
          <div className="space-y-2">
            {data.topBuyers.map((buyer, i) => (
              <div key={buyer.name} className="flex items-center gap-3 p-2.5 rounded-lg bg-gray-50">
                <span className="text-xs font-bold text-gray-400 w-5 text-center">{i + 1}</span>
                <span className="flex-1 text-sm text-gray-700 truncate">{buyer.name}</span>
                <span className="text-xs text-gray-400">{buyer.count > 1 ? `${buyer.count} animaux` : `${buyer.count} animal`}</span>
                <span className="text-sm font-semibold text-green-700">{formatEuro(buyer.total)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Statistiques mortalité */}
      {(data.mortsCount > 0 || data.allTimeMorts > 0) && (
        <div className="bg-white rounded-xl shadow p-4 border-l-4 border-gray-400">
          <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span>💀</span>
            Mortalité — statistiques
          </h3>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-gray-700">{data.mortsCount}</div>
              <div className="text-xs text-gray-500 mt-0.5">Morts en {annee}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-gray-700">{data.tauxMortalite.toFixed(1)} %</div>
              <div className="text-xs text-gray-500 mt-0.5">Taux cumulé</div>
            </div>
          </div>

          {data.statsParCause.length > 0 && (
            <>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Répartition par cause ({annee})
              </h4>
              <div className="space-y-2">
                {data.statsParCause.map((s) => (
                  <div key={s.cause} className="flex items-center gap-3">
                    <span className="text-xs text-gray-600 w-32 shrink-0 truncate">{s.cause}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div className="bg-gray-500 h-2 rounded-full" style={{ width: `${s.pct}%` }} />
                    </div>
                    <span className="text-xs font-semibold text-gray-700 w-12 text-right shrink-0">
                      {s.pct} %
                    </span>
                    <span className="text-xs text-gray-400 shrink-0">×{s.count}</span>
                  </div>
                ))}
              </div>
              {data.mortsAnneeSansProbleme > 0 && (
                <p className="text-xs text-gray-400 mt-2">
                  + {data.mortsAnneeSansProbleme} mort{data.mortsAnneeSansProbleme > 1 ? "s" : ""} sans cause renseignée
                </p>
              )}
            </>
          )}
        </div>
      )}

      </div></details>
      {/* Historique individuel : conserve les autres types de sortie et les actions d’annulation. */}
      {(() => {
        type SortieItem =
          | { kind: "sortie"; date: Date; id: string; data: (typeof data.sorties)[number] }
          | { kind: "historique"; date: Date; id: string; data: (typeof data.ventesHistoriques)[number] };

        const items: SortieItem[] = [
          ...data.sorties.map((s) => ({ kind: "sortie" as const, date: s.date, id: s.id, data: s })),
          ...data.ventesHistoriques.map((v) => ({ kind: "historique" as const, date: v.date, id: v.id, data: v })),
        ].sort((a, b) => b.date.getTime() - a.date.getTime());

        const totalCount = items.length;

        return (
          <details className="bg-white rounded-xl shadow p-3">
            <summary className="cursor-pointer font-semibold text-gray-800 mb-2">
              Historique des sorties individuelles {annee} ({totalCount})
            </summary>
            <PrixGroupes key={annee} ventes={data.sorties.flatMap((sortie) => {
              const mode = missingPriceMode(sortie);
              return mode ? [{ id: sortie.id, mode, numero: sortie.animal.nutrav, nom: sortie.animal.nobovi,
                date: sortie.date.toISOString(), acheteur: sortie.acheteur }] : [];
            })} />
            {totalCount === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">Aucune sortie enregistrée pour {annee}</p>
            ) : (
              <div className="space-y-1.5">
                {items.map((item) => {
                  if (item.kind === "sortie") {
                    const sortie = item.data;
                    const poidsAffiche = (sortie.modeVente ?? (sortie.type === "ELEVAGE" ? "VIF" : "CARCASSE")) === "VIF"
                      ? (sortie.poidsVifVente ?? sortie.poids)
                      : (sortie.poidsCarcasse ?? sortie.poids);
                    const prixAffiche = (sortie.modeVente ?? (sortie.type === "ELEVAGE" ? "VIF" : "CARCASSE")) === "VIF"
                      ? (sortie.prixKgVif ?? sortie.prixKilo)
                      : (sortie.prixKgCarcasse ?? sortie.prixKilo);
                    const totalAffiche = sortie.prixDefinitifHT ?? sortie.prixPrevuHT;
                    return (
                      <div key={`s-${sortie.id}`} className="border border-gray-100 bg-white rounded-lg px-2.5 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Link
                              href={`/troupeau/${sortie.animal.nutrav}`}
                              className="bg-gray-700 text-white text-xs font-bold px-2 py-0.5 rounded font-mono shrink-0"
                            >
                              {sortie.animal.nutrav}
                            </Link>
                            <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full shrink-0">
                              {sortie.sexeSortie ?? sortie.animal.sexbov}
                            </span>
                            <span className="text-sm font-medium text-gray-700 truncate">
                              {sortie.animal.nobovi ?? "—"}
                            </span>
                          </div>
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${typeBadge[sortie.type] ?? "bg-gray-100 text-gray-600"}`}>
                            {typeLabel[sortie.type] ?? sortie.type}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-gray-400 truncate" title={[sortie.acheteur, sortie.causeMortalite, sortie.notes].filter(Boolean).join(" · ")}>
                          {new Date(sortie.date).toLocaleDateString("fr-FR")}
                          {sortie.acheteur && <> · {sortie.acheteur}</>}
                          {sortie.causeMortalite && <> · {sortie.causeMortalite}</>}
                          {sortie.notes && <> · {sortie.notes}</>}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-xs text-gray-600 truncate">
                            {poidsAffiche != null && `${poidsAffiche.toLocaleString("fr-FR")} kg`}
                            {poidsAffiche != null && prixAffiche != null && " × "}
                            {prixAffiche != null && `${prixAffiche.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/kg`}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {totalAffiche != null && <span className="font-bold text-sm text-green-700 mr-1">{formatEuro(totalAffiche)}</span>}
                            <EditSortieDrawer sortie={{
                            id: sortie.id,
                            date: sortie.date.toISOString(),
                            type: sortie.type,
                            acheteur: sortie.acheteur,
                            poids: sortie.poids,
                            poidsVif: sortie.poidsVif,
                            rendementCarcasse: sortie.rendementCarcasse,
                            prixKilo: sortie.prixKilo,
                            prixDefinitifHT: sortie.prixDefinitifHT,
                            prixPrevuHT: sortie.prixPrevuHT,
                            notes: sortie.notes,
                            causeMortalite: sortie.causeMortalite,
                            categorieSortie: sortie.categorieSortie,
                            sexeSortie: sortie.sexeSortie,
                            modeVente: sortie.modeVente,
                            poidsVifVente: sortie.poidsVifVente,
                            prixKgVif: sortie.prixKgVif,
                            poidsCarcasse: sortie.poidsCarcasse,
                            prixKgCarcasse: sortie.prixKgCarcasse,
                            animalId: sortie.animalId,
                            animal: { nutrav: sortie.animal.nutrav, nobovi: sortie.animal.nobovi, sexbov: sortie.animal.sexbov, categorie: sortie.animal.categorie },
                            }} />
                            <AnnulerSortieButton sortieId={sortie.id} nutrav={sortie.animal.nutrav} />
                          </div>
                        </div>
                      </div>
                    );
                  } else {
                    const vh = item.data;
                    const venteCarcasse = vh.typeVente.toLowerCase() === "carcasse";
                    const poidsAffiche = venteCarcasse ? vh.poidsCarc : vh.poidsVif;
                    const prixAffiche = venteCarcasse ? vh.prixKgCarc : vh.prixKgVif;
                    return (
                      <div key={`h-${vh.id}`} className="border border-gray-100 bg-white rounded-lg px-2.5 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {vh.nutrav ? (
                              <span className="bg-gray-500 text-white text-xs font-bold px-2 py-0.5 rounded font-mono shrink-0">
                                {vh.nutrav}
                              </span>
                            ) : (
                              <span className="bg-gray-300 text-gray-600 text-xs font-bold px-2 py-0.5 rounded font-mono shrink-0">
                                —
                              </span>
                            )}
                            <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full shrink-0">
                              {vh.sexe ?? "—"}
                            </span>
                            <span className="text-sm font-medium text-gray-700 truncate">
                              {vh.typeAnimal}
                            </span>
                          </div>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 shrink-0">
                            {vh.typeVente === "mort" ? "Mort" : (venteCarcasse ? "Boucherie" : "Vente vif")}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-gray-400 truncate" title={[vh.acheteur, "Historique Excel", vh.notes].filter(Boolean).join(" · ")}>
                          {new Date(vh.date).toLocaleDateString("fr-FR")}
                          {vh.acheteur && <> · {vh.acheteur}</>}
                          <> · Historique Excel</>
                          {vh.notes && <> · {vh.notes}</>}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-xs text-gray-600 truncate">
                            {poidsAffiche != null && `${poidsAffiche.toLocaleString("fr-FR")} kg`}
                            {poidsAffiche != null && prixAffiche != null && " × "}
                            {prixAffiche != null && `${prixAffiche.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/kg`}
                          </span>
                          {vh.total != null && <span className="font-bold text-sm text-green-700 shrink-0">{formatEuro(vh.total)}</span>}
                        </div>
                      </div>
                    );
                  }
                })}
              </div>
            )}
          </details>
        );
      })()}
    </div>
  );
}
