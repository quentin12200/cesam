export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { anciennesVentesNonComptabilisees, estVenteVeau } from "@/lib/vente-historique-rapprochement";
import { billedSalesById, saleTicketsWithBilled, shownSaleAmount, type BilledSaleLine } from "@/lib/sale-ticket-finances";
import { readSaleTicketBilled, readSaleTicketGroups } from "@/lib/sale-ticket-groups";
import { groupSaleTickets, saleTicketMode } from "@/lib/sale-tickets";
import StatsClient from "./StatsClient";

import BackButton from "@/app/components/BackButton";
export interface AnneeStats {
  annee: number;
  veauxCount: number;
  veauxMCount: number;
  veauxFCount: number;
  veauxKgTotal: number;
  veauxPrixMoyen: number | null;
  veauxCA: number;
  veauxParSexe?: { M: StatsVeaux; F: StatsVeaux };
  vachesCount: number;
  vachesKgCarcasse: number;
  vachesPrixMoyen: number | null;
  vachesCA: number;
  caTotal: number;
  tauxProductivite: number | null;
  isHistorique?: boolean;
}

type StatsVeaux = { kg: number; ca: number; prix: number | null };

export interface SortieDetail {
  id: string;
  date: string;
  type: string;
  acheteur: string | null;
  poids: number | null;
  poidsVif: number | null;
  rendementCarcasse: number | null;
  prixKilo: number | null;
  prixDefinitifHT: number | null;
  prixPrevuHT: number | null;
  facture: BilledSaleLine | null;
  notes: string | null;
  causeMortalite: string | null;
  categorieSortie: string | null;
  sexeSortie: string | null;
  modeVente: string | null;
  poidsVifVente: number | null;
  prixKgVif: number | null;
  poidsCarcasse: number | null;
  prixKgCarcasse: number | null;
  isVeau: boolean;
  animal: { nutrav: string; nobovi: string | null; sexbov: string };
}

export interface VenteHisto {
  id: string;
  annee: number;
  typeAnimal: string;
  typeVente: string;
  nutrav: string | null;
  animalNom: string | null;
  sexe: string | null;
  poidsVif: number | null;
  prixKgVif: number | null;
  poidsCarc: number | null;
  prixKgCarc: number | null;
  acheteur: string | null;
  date: string;
  total: number | null;
  notes: string | null;
  causeMortalite: string | null;
}

async function getStatsPluri(): Promise<{ stats: AnneeStats[]; sortiesParAnnee: Record<number, SortieDetail[]>; ventesHisto: VenteHisto[] }> {
  const anneeMin = new Date().getFullYear() - 10;

  const [sorties, velagesParAnneeRaw, historiques, ventesHistoRaw, lots, billed, ventesImporteesHorsPeriode] = await Promise.all([
    prisma.sortie.findMany({
      where: { date: { gte: new Date(`${anneeMin}-01-01`) } },
      include: {
        animal: {
          select: {
            nutrav: true, nobovi: true, sexbov: true,
            velageVeau: { select: { id: true } },
          },
        },
      },
      orderBy: { date: "desc" },
    }),
    prisma.velage.findMany({
      where: { date: { gte: new Date(`${anneeMin}-01-01`) } },
      select: { date: true },
    }),
    prisma.statsAnnuelle.findMany({ orderBy: { annee: "asc" } }).catch(() => []),
    prisma.venteHistorique.findMany({ orderBy: [{ annee: "asc" }, { date: "asc" }] }),
    readSaleTicketGroups(),
    readSaleTicketBilled(),
    prisma.sortie.findMany({where:{id:{startsWith:"vente-historique-FR"},date:{lt:new Date(`${anneeMin}-01-01`)}},include:{animal:{select:{nutrav:true,sexbov:true,velageVeau:{select:{id:true}}}}}}),
  ]);

  const billedById = billedSalesById(saleTicketsWithBilled(groupSaleTickets(sorties, lots), lots, billed));
  const amount = (sale: (typeof sorties)[number]) => shownSaleAmount(sale, billedById.get(sale.id)) ?? 0;
  const price = (sale: (typeof sorties)[number]) => billedById.get(sale.id)?.price
    ?? (saleTicketMode(sale) === "CARCASSE" ? sale.prixKgCarcasse : sale.prixKgVif) ?? sale.prixKilo;
  const vif = (sale: (typeof sorties)[number]) => {
    const fact = billedById.get(sale.id);
    return (fact?.mode === "VIF" ? fact.averageKg : null)
      ?? sale.poidsVifVente ?? sale.poidsVif ?? (saleTicketMode(sale) === "VIF" ? sale.poids : null) ?? 0;
  };

  const velagesCountByAnnee = new Map<number, number>();
  for (const v of velagesParAnneeRaw) {
    const annee = new Date(v.date).getFullYear();
    velagesCountByAnnee.set(annee, (velagesCountByAnnee.get(annee) ?? 0) + 1);
  }

  const byAnnee = new Map<number, typeof sorties>();
  for (const s of sorties) {
    const annee = new Date(s.date).getFullYear();
    if (!byAnnee.has(annee)) byAnnee.set(annee, []);
    byAnnee.get(annee)!.push(s);
  }

  const ventesHistoUniquesRaw = anciennesVentesNonComptabilisees(ventesHistoRaw,[...sorties,...ventesImporteesHorsPeriode]);

  // Années avec sorties réelles
  const anneesReelles = new Set(byAnnee.keys());

  // Années historiques (saisies manuellement, sans sortie réelle)
  const statsReelles = [...anneesReelles].sort().map((annee) => {
    const rows = byAnnee.get(annee) ?? [];
    const veaux = rows.filter((s) => s.type === "ELEVAGE" && estVenteVeau(s));
    const vaches = rows.filter((s) => s.type === "BOUCHERIE");
    const elevageVaches = rows.filter((s) => s.type === "ELEVAGE" && !estVenteVeau(s));

    const ventesHistoAnnee = ventesHistoUniquesRaw.filter((v) => v.annee === annee && v.typeVente !== "mort");
    const veauxHisto = ventesHistoAnnee.filter((v) => ["veau", "veaux"].includes(v.typeAnimal.trim().toLowerCase()));
    const vachesHisto = ventesHistoAnnee.filter((v) => v.typeAnimal.trim().toLowerCase().startsWith("vache"));

    const veauxCount = veaux.length + veauxHisto.length;
    const summarizeVeaux = (live: typeof veaux, history: typeof veauxHisto): StatsVeaux => {
      const prices = [...live.map(price), ...history.map(v => v.prixKgVif ?? v.prixKgCarc)]
        .filter((value): value is number => value !== null);
      return {
        kg: live.reduce((sum, sale) => sum + vif(sale), 0) + history.reduce((sum, sale) => sum + (sale.poidsVif ?? 0), 0),
        ca: live.reduce((sum, sale) => sum + amount(sale), 0) + history.reduce((sum, sale) => sum + (sale.total ?? 0), 0),
        prix: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null,
      };
    };
    const { kg: veauxKgTotal, prix: veauxPrixMoyen, ca: veauxCA } = summarizeVeaux(veaux, veauxHisto);
    const veauxSexe = (sexe: "M" | "F") => veaux.filter(v => (v.sexeSortie ?? v.animal.sexbov) === sexe);
    const histoSexe = (sexe: "M" | "F") => veauxHisto.filter(v => v.sexe?.toUpperCase() === sexe);
    const veauxParSexe = {
      M: summarizeVeaux(veauxSexe("M"), histoSexe("M")),
      F: summarizeVeaux(veauxSexe("F"), histoSexe("F")),
    };

    const vachesCount = vaches.length + vachesHisto.length;
    const vachesKgCarcasse = vaches.reduce((sum, sale) => {
      const fact = billedById.get(sale.id);
      return sum + ((fact?.mode === "CARCASSE" ? fact.averageKg : null) ?? sale.poidsCarcasse ?? sale.poids ?? 0);
    }, 0)
      + vachesHisto.reduce((s, v) => s + (v.poidsCarc ?? v.poidsVif ?? 0), 0);
    const vachesPrix = [
      ...vaches.map(price).filter((v): v is number => v !== null),
      ...vachesHisto.map((v) => v.prixKgCarc ?? v.prixKgVif).filter((v): v is number => v != null),
    ];
    const vachesPrixMoyen = vachesPrix.length ? vachesPrix.reduce((a, b) => a + b, 0) / vachesPrix.length : null;
    const vachesCA = [...vaches, ...elevageVaches].reduce(
      (s, v) => s + amount(v), 0
    ) + vachesHisto.reduce((s, v) => s + (v.total ?? 0), 0);

    const caTotal = veauxCA + vachesCA;
    const velagesAnnee = velagesCountByAnnee.get(annee) ?? 0;
    const tauxProductivite = velagesAnnee > 0 ? Math.round((veauxCount / velagesAnnee) * 100) : null;

    const veauxMCount = veauxSexe("M").length + histoSexe("M").length;
    const veauxFCount = veauxSexe("F").length + histoSexe("F").length;
    return { annee, veauxCount, veauxMCount, veauxFCount, veauxKgTotal, veauxPrixMoyen, veauxCA, veauxParSexe, vachesCount, vachesKgCarcasse, vachesPrixMoyen, vachesCA, caTotal, tauxProductivite, isHistorique: ventesHistoAnnee.length > 0 };
  });

  // Fusionner avec historiques (les années historiques qui n'ont pas de sorties réelles)
  const statsHistoriques: AnneeStats[] = historiques
    .filter((h) => !anneesReelles.has(h.annee))
    .map((h) => ({
      annee: h.annee,
      veauxCount: h.veauxCount,
      veauxMCount: h.veauxMCount ?? 0,
      veauxFCount: h.veauxFCount ?? 0,
      veauxKgTotal: h.veauxKgTotal,
      veauxPrixMoyen: h.veauxPrixMoyen,
      veauxCA: h.veauxCA,
      vachesCount: h.vachesCount,
      vachesKgCarcasse: h.vachesKgCarcasse,
      vachesPrixMoyen: h.vachesPrixMoyen,
      vachesCA: h.vachesCA,
      caTotal: h.veauxCA + h.vachesCA,
      tauxProductivite: h.velagesCount > 0 ? Math.round((h.veauxCount / h.velagesCount) * 100) : null,
      isHistorique: true,
    }));

  const stats = [...statsHistoriques, ...statsReelles].sort((a, b) => a.annee - b.annee);

  const sortiesParAnnee: Record<number, SortieDetail[]> = {};
  for (const annee of anneesReelles) {
    const rows = byAnnee.get(annee) ?? [];
    sortiesParAnnee[annee] = rows.map((s) => ({
      id: s.id,
      date: s.date.toISOString(),
      type: s.type,
      acheteur: s.acheteur,
      poids: s.poids,
      poidsVif: s.poidsVif,
      rendementCarcasse: s.rendementCarcasse,
      prixKilo: s.prixKilo,
      prixDefinitifHT: s.prixDefinitifHT,
      prixPrevuHT: s.prixPrevuHT,
      facture: billedById.get(s.id) ?? null,
      notes: s.notes,
      causeMortalite: s.causeMortalite,
      categorieSortie: s.categorieSortie,
      sexeSortie: s.sexeSortie,
      modeVente: s.modeVente,
      poidsVifVente: s.poidsVifVente,
      prixKgVif: s.prixKgVif,
      poidsCarcasse: s.poidsCarcasse,
      prixKgCarcasse: s.prixKgCarcasse,
      isVeau: s.type === "ELEVAGE" && estVenteVeau(s),
      animal: { nutrav: s.animal.nutrav, nobovi: s.animal.nobovi, sexbov: s.animal.sexbov },
    }));
  }

  const nutravsHistoriques = [...new Set(ventesHistoUniquesRaw.map((v) => v.nutrav).filter((v): v is string => Boolean(v)))];
  const animauxHistoriques = nutravsHistoriques.length
    ? await prisma.animal.findMany({
        where: { nutrav: { in: nutravsHistoriques } },
        select: { nutrav: true, nobovi: true },
      })
    : [];
  const nomsAnimaux = new Map(animauxHistoriques.map((animal) => [animal.nutrav, animal.nobovi]));

  const ventesHisto: VenteHisto[] = ventesHistoUniquesRaw.map((v) => ({
    id: v.id,
    annee: v.annee,
    typeAnimal: v.typeAnimal,
    typeVente: v.typeVente,
    nutrav: v.nutrav,
    animalNom: v.nutrav ? (nomsAnimaux.get(v.nutrav) ?? null) : null,
    sexe: v.sexe,
    poidsVif: v.poidsVif,
    prixKgVif: v.prixKgVif,
    poidsCarc: v.poidsCarc,
    prixKgCarc: v.prixKgCarc,
    acheteur: v.acheteur,
    date: v.date.toISOString(),
    total: v.total,
    notes: v.notes,
    causeMortalite: v.causeMortalite,
  }));

  return { stats, sortiesParAnnee, ventesHisto };
}

export default async function FinancesStatsPage() {
  const { stats, sortiesParAnnee, ventesHisto } = await getStatsPluri();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-4 space-y-5 max-w-2xl md:max-w-4xl lg:max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mt-2">
          <BackButton className="p-2 bg-white rounded-lg shadow text-gray-600 hover:bg-gray-50" iconSize={18} />
          <h2 className="text-xl font-bold text-gray-800 flex-1">Ventes pluriannuelles</h2>
          <span className="text-xs text-gray-400">{stats.length} année{stats.length > 1 ? "s" : ""}</span>
        </div>
        <StatsClient stats={stats} sortiesParAnnee={sortiesParAnnee} ventesHisto={ventesHisto} />
      </div>
    </div>
  );
}
