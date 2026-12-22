export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import {resoudreDelaisMedicament} from "@/lib/withdrawal-prefill";
import Link from "next/link";
import { Pill, Printer } from "lucide-react";
import PharmacieClient, { type MedicamentItem } from "./PharmacieClient";
import { type OrdonnanceItem } from "@/app/ordonnances/OrdonnancesClient";
import { ordonnanceSourceKey, regrouperOrdonnancesPourListe } from "@/lib/ordonnance-list";

import BackButton from "@/app/components/BackButton";
import SanitaireTabs from "@/components/SanitaireTabs";
async function getData() {
  const [medicaments, ordonnancesRaw] = await Promise.all([
    prisma.medicament.findMany({
      orderBy: { nom: "asc" },
      select: {
        id: true, nom: true, dci: true, categorie: true, voie: true,
        dosagePourKg: true, uniteDosage: true, delaiAttenteViandeJ: true, delaiAttenteLaitJ: true,
        temporaire: true, prescriptionRequise: true, actif: true, favori: true, actions: true,
        stockActuel: true, stockUnite: true, stockSeuilAlert: true,
        conditionnements: {
          where: { actif: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true, quantiteFlacon: true, uniteFlacon: true,
            doses: true, prixFlaconEur: true,
          },
        },
        preconisations: {
          where: { statut: { not: "REJETE" } },
          orderBy: [{ statut: "asc" }, { createdAt: "asc" }],
          select: {
            id: true, indicationMotif: true, categorieAnimaux: true,
            dose: true, unite: true, doseBase: true, voie: true, statut: true, agePoidsConcerne: true,
            delaiAttenteViandeJ: true, delaiAttenteLaitTraites: true,
          },
        },
      },
    }),
    prisma.ordonnance.findMany({
      orderBy: { date: "desc" },
      take: 200,
      include: {
        extraction: { select: { id: true } },
        medicaments: { select: { nomExtrait: true }, orderBy: { createdAt: "asc" } },
      },
    }),
  ]);

  const medicamentItems: MedicamentItem[] = medicaments.map((m) => ({
    id: m.id,
    nom: m.nom,
    dci: m.dci,
    categorie: m.categorie,
    voie: m.voie,
    dosagePourKg: m.dosagePourKg,
    uniteDosage: m.uniteDosage,
    delaiAttenteViandeJ: resoudreDelaisMedicament(m,m.voie).viande,
    delaiAttenteLaitJ: resoudreDelaisMedicament(m,m.voie).lait,
    prescriptionRequise: m.prescriptionRequise,
    actif: m.actif,
    temporaire: m.temporaire,
    favori: m.favori,
    actions: m.actions,
    stockActuel: m.stockActuel,
    stockUnite: m.stockUnite,
    stockSeuilAlert: m.stockSeuilAlert,
    conditionnements: m.conditionnements,
    preconisations: m.preconisations.slice(0,3),
  }));

  const ordonnanceItems: OrdonnanceItem[] = regrouperOrdonnancesPourListe(ordonnancesRaw.map((o) => ({
    id: o.id,
    date: o.date.toISOString(),
    numero: o.numero,
    veterinaireNom: o.veterinaireNom,
    medicamentNom: o.medicamentNom,
    dose: o.dose,
    uniteDosage: o.uniteDosage,
    referenceValue: o.referenceValue,
    referenceUnit: o.referenceUnit,
    referenceType: o.referenceType,
    voie: o.voie,
    dureeJours: o.dureeJours,
    motif: o.motif,
    animaux: o.animaux,
    statut: o.statut,
    notes: o.notes,
    photoUrl: o.photoUrl,
    extractionId: o.extraction?.id,
    sourceKey: ordonnanceSourceKey({
      id: o.id,
      extractionId: o.extraction?.id,
      photoUrl: o.photoUrl,
      photoUrls: o.photoUrls,
    }),
    medicaments: o.medicaments,
  })));

  return { medicamentItems, ordonnanceItems };
}

export default async function PharmaciePage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const params = await searchParams;
  const { medicamentItems, ordonnanceItems } = await getData();
  const initialView = params.vue === "ordonnances" ? "ordonnances" : "medicaments";

  return (
    <div className="p-4 space-y-4 max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto pb-24">
      <SanitaireTabs />
      <div className="flex items-center gap-3 mt-2">
        <BackButton className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50" iconSize={18} />
        <div className="flex items-center gap-2 flex-1">
          <Pill size={20} className="text-blue-600" />
          <h2 className="text-xl font-bold text-gray-800">Pharmacie</h2>
        </div>
        <Link
          href="/pharmacie/impression"
          className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50"
          title="Imprimer les traitements en cours"
        >
          <Printer size={18} />
        </Link>
      </div>

      <PharmacieClient
        medicaments={medicamentItems}
        ordonnances={ordonnanceItems}
        initialView={initialView}
      />
    </div>
  );
}
