export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { getPreparationsVaccinales } from "@/lib/vaccine-preparation-data";
import { getAttenteInfoForTraitement, delaisInconnus } from "@/lib/withdrawal";
import { differenceInDays, addDays } from "date-fns";
import Link from "next/link";
import { Settings, Printer, Building2, BookOpen, Plus, Syringe, ChevronRight } from "lucide-react";
import type { EvenementItem } from "./SanitaireClient";
import EvenementsTab, { type TraitementItem } from "./EvenementsTab";
import SanitaireTabs from "@/components/SanitaireTabs";
import HoofPrintIcon from "@/components/HoofPrintIcon";

async function getSanitaireData() {
  const now = new Date();
  const [evenementsRaw, traitementsRaw] = await Promise.all([
    prisma.evenementSanitaire.findMany({
      include: { animal: { select: { nutrav: true, nobovi: true } }, symptomes: { select: { libelle: true } } },
      orderBy: { date: "desc" },
      take: 100,
    }),
    prisma.traitement.findMany({
      include: {
        animal: { select: { nutrav: true, nobovi: true } },
        medicament: { select: { id: true, delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } },
      },
      orderBy: { dateDebut: "desc" },
      take: 100,
    }),
  ]);

  const evenements: EvenementItem[] = evenementsRaw.map((e) => ({
    id: e.id,
    animalNutrav: e.animal.nutrav,
    animalNom: e.animal.nobovi,
    type: e.type,
    symptomes: e.symptomes.map((s) => s.libelle),
    date: e.date.toISOString(),
    description: e.description,
    resolu: e.resolu,
  }));

  const traitements: TraitementItem[] = traitementsRaw.map((t) => {
    const dateDebut = new Date(t.dateDebut);
    const traitementRepete = !t.doseUnique && (t.dureeJours > 1 || Boolean(t.frequence));
    const dateFin = traitementRepete ? addDays(dateDebut, t.dureeJours) : null;
    const attente = getAttenteInfoForTraitement(t, now);
    const delaiViande = t.delaiAttenteViandeJ ?? t.medicament?.delaiAttenteViandeJ ?? null;
    const dateFinAttente = attente.dateFinAttenteViande;
    const enCours = traitementRepete && t.statut === "EN_COURS" && dateFin !== null && now < dateFin;
    const enAttente = attente.enAttente || delaisInconnus(t).viande;
    const joursRestantsAttente = dateFinAttente ? differenceInDays(dateFinAttente, now) : null;

    return {
      id: t.id,
      animalNutrav: t.animal.nutrav,
      animalNom: t.animal.nobovi,
      medicamentNom: t.medicamentNom,
      medicamentId: t.medicamentId,
      dateDebut: dateDebut.toISOString(),
      dateFin: dateFin?.toISOString() ?? null,
      dureeJours: t.dureeJours,
      voie: t.voie,
      dose: t.dose,
      uniteDosage: t.uniteDosage,
      motif: t.motif,
      veterinaire: t.veterinaire,
      statut: t.statut,
      notes: t.notes,
      delaiAttenteViandeJ: delaisInconnus(t).viande ? null : delaiViande,
      viandeInterdite: attente.viandeInterdite,
      laitInterdit: attente.laitInterdit,
      dateFinAttente: dateFinAttente?.toISOString() ?? null,
      enCours,
      enAttente,
      joursRestantsAttente,
    };
  });

  return { evenements, traitements };
}

export default async function SanitairePage() {
  const [{ evenements, traitements }, preparations] = await Promise.all([
    getSanitaireData(),
    getPreparationsVaccinales().catch(() => null),
  ]);
  const animauxAVacciner = preparations && new Set(
    preparations.flatMap(({ lignes }) => lignes
      .filter(({ statut }) => statut === "A_FAIRE" || statut === "EN_RETARD" || statut === "EN_RETARD_LEGER")
      .map(({ animalId }) => animalId)),
  ).size;

  return (
    <div className="p-4 space-y-4 max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto pb-24">
      <SanitaireTabs />
      <div className="flex items-center gap-3 mt-2">
        <h2 className="text-xl font-bold text-gray-800">Sanitaire</h2>
        <div className="ml-auto flex gap-2">
          <Link
            href="/config/protocoles"
            className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50"
            title="Configurer les protocoles"
          >
            <Settings size={18} />
          </Link>
          <Link
            href="/config/exploitation"
            className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50"
            title="Identité exploitation"
          >
            <Building2 size={18} />
          </Link>
        </div>
      </div>

      <Link
        href="/sanitaire/vaccins"
        className="flex min-h-14 items-center gap-3 rounded-xl bg-green-700 px-4 py-3 text-white shadow hover:bg-green-800"
      >
        <Syringe size={22} aria-hidden="true" className="shrink-0" />
        <span className="flex-1 font-bold">Tableau vaccinal</span>
        {animauxAVacciner !== null && (
          <span className="rounded-full bg-white px-2.5 py-1 text-sm font-semibold text-green-900">
            {animauxAVacciner} à faire
          </span>
        )}
        <ChevronRight size={18} aria-hidden="true" className="shrink-0" />
      </Link>

      <Link href="/parage?returnTo=%2Fsanitaire#liste-parage"
        className="flex min-h-12 items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-2 font-semibold text-emerald-900 hover:bg-emerald-50">
        <HoofPrintIcon size={20} className="shrink-0" />
        <span className="flex-1">Liste de parage</span>
        <ChevronRight size={18} aria-hidden="true" />
      </Link>

      <Link
        href="/sanitaire/nouvel-evenement?returnTo=%2Fsanitaire"
        className="flex items-center justify-center gap-2 w-full py-3 bg-blue-600 text-white rounded-xl font-semibold shadow hover:bg-blue-700 transition-colors"
      >
        <Plus size={18} />
        Nouvel événement sanitaire
      </Link>

      <nav aria-label="Consultation sanitaire" className="flex flex-wrap gap-2">
        {[
          { href: "/sanitaire/carnet", label: "Carnet sanitaire", Icon: BookOpen },
          { href: "/sanitaire/impression", label: "Imprimer par animal ou protocole", Icon: Printer },
        ].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <Icon size={16} aria-hidden="true" className="shrink-0" />
            {label}
          </Link>
        ))}
      </nav>

      <EvenementsTab evenements={evenements} traitements={traitements} />

      <Link href="/sanitaire/vaccins?vue=rappels-semaine" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 hover:bg-emerald-100">
        <span><span className="block font-semibold">Rappels vaccins cette semaine</span><span className="block text-sm">Ouvrir la liste déjà filtrée</span></span>
        <ChevronRight size={18} aria-hidden="true" />
      </Link>
    </div>
  );
}
