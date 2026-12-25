import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Scissors } from "lucide-react";
import { differenceInDays, subDays } from "date-fns";

import BackButton from "@/app/components/BackButton";
import WeaningDryOffPanel from "@/app/components/WeaningDryOffPanel";
import { getWeaningDryOffCandidates } from "@/lib/weaning-dry-off-data";
import { resolveCalfMother } from "@/lib/weaning-dry-off";
// Page sans segment dynamique ni searchParams : sans cette directive, Next.js
// la fige en HTML statique au moment du build et ne reflète plus les
// évolutions de la base tant qu'un nouveau déploiement n'a pas lieu.
export const dynamic = "force-dynamic";

interface VeauSevre {
  id: string;
  nutrav: string;
  nobovi: string | null;
  danais: Date;
  dateSevrage: Date;
  ageSevrageJours: number;
  mereNutrav: string | null;
  mereNobovi: string | null;
}

interface MereTarieRecente {
  id: string;
  nutrav: string;
  nobovi: string | null;
  dateTarie: Date;
}

async function getVeauxSevres(): Promise<VeauSevre[]> {
  // Seuls les sevrages avec une date connue sont listés (les sevrages
  // antérieurs à ce suivi, sans date exacte, ne sont pas exploitables ici).
  // Passé un an, ce ne sont plus des veaux mais des génisses/vaches : on les
  // sort de ce suivi opérationnel (sinon la table finit par contenir tout le
  // troupeau adulte, ce qui n'a plus d'intérêt).
  const unAn = subDays(new Date(), 365);
  const animaux = await prisma.animal.findMany({
    where: { sevreFait: true, dateSevrage: { not: null }, danais: { gte: unAn } },
    select: {
      id: true,
      nutrav: true,
      nobovi: true,
      danais: true,
      dateSevrage: true,
      velageVeau: {
        select: {
          vache: { select: { nutrav: true, nobovi: true } },
        },
      },
      veauxVelage: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          velage: {
            select: {
              vache: { select: { nutrav: true, nobovi: true } },
            },
          },
        },
      },
      mere: { select: { nutrav: true, nobovi: true } },
    },
    orderBy: { dateSevrage: "desc" },
  });

  return animaux.map((a) => {
    const mere = resolveCalfMother(a);
    const dateSevrage = a.dateSevrage as Date;
    return {
      id: a.id,
      nutrav: a.nutrav,
      nobovi: a.nobovi,
      danais: a.danais,
      dateSevrage,
      ageSevrageJours: differenceInDays(dateSevrage, a.danais),
      mereNutrav: mere?.nutrav ?? null,
      mereNobovi: mere?.nobovi ?? null,
    };
  });
}

async function getMeresTariesRecemment(): Promise<MereTarieRecente[]> {
  const animaux = await prisma.animal.findMany({
    where: {
      statut: "ACTIF",
      tarieFaite: true,
      dateTarie: { gte: subDays(new Date(), 14) },
    },
    select: {
      id: true,
      nutrav: true,
      nobovi: true,
      dateTarie: true,
    },
    orderBy: { dateTarie: "desc" },
  });
  return animaux.flatMap((animal) =>
    animal.dateTarie
      ? [{ ...animal, dateTarie: animal.dateTarie }]
      : []
  );
}

export default async function SevragePage() {
  const [veaux, meresTariesRecemment, weaningDryOff] = await Promise.all([
    getVeauxSevres(),
    getMeresTariesRecemment(),
    getWeaningDryOffCandidates(),
  ]);

  return (
    <div className="max-w-3xl mx-auto p-3 sm:p-4 pb-24 space-y-3">
      <div className="flex flex-wrap items-center gap-3 mt-2">
        <BackButton className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50" iconSize={18} />
        <div className="flex-1">
          <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
            <Scissors size={20} className="text-orange-600" />
            Sevrage et tarissement
          </h2>
        </div>
        <Link
          href="/troupeau/sevrage/impression"
          className="shrink-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-center text-sm font-semibold text-gray-800 shadow-sm"
        >
          🖨️ Imprimer la liste
        </Link>
      </div>
      <WeaningDryOffPanel
        initialCandidates={weaningDryOff.candidates}
        thresholdMonths={weaningDryOff.thresholdMonths}
        fullPage
        history={veaux.map(v => ({
          id: v.id, nutrav: v.nutrav, nobovi: v.nobovi,
          birthDate: v.danais.toISOString(), weaningDate: v.dateSevrage.toISOString(),
          ageWeaningDays: v.ageSevrageJours, recent: differenceInDays(new Date(),v.dateSevrage)>=0 && differenceInDays(new Date(),v.dateSevrage)<=14, motherNutrav: v.mereNutrav, motherName: v.mereNobovi,
        }))}
        dryOffHistory={meresTariesRecemment.map(mere => ({
          id: mere.id, nutrav: mere.nutrav, nobovi: mere.nobovi, dryOffDate: mere.dateTarie.toISOString(),
        }))}
      />
    </div>
  );
}
