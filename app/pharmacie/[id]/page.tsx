export const dynamic = "force-dynamic";

import Link from "next/link";
import { lireCollagePharmacie } from "@/lib/ordonnance-collage-pharmacie";
import { notFound } from "next/navigation";
import { Pill } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { proposerDelaisOrdonnanceActe } from "@/lib/ordonnance-delais-acte";
import { delaisInconnus } from "@/lib/withdrawal";
import MedicamentFicheClient from "./MedicamentFicheClient";

import BackButton from "@/app/components/BackButton";
interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function MedicamentDetailPage({ params }: PageProps) {
  const { id } = await params;

  const [medicament, traitements, ordonnanceLinks] = await Promise.all([
    prisma.medicament.findUnique({
      where: { id },
      include: {
        preconisations: { orderBy: { createdAt: "asc" } },
        termes: { orderBy: { ordre: "asc" } },
        conditionnements: { where: { actif: true }, orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.traitement.findMany({
      where: { medicamentId: id },
      include: {
        animal: { select: { nutrav: true, nobovi: true } },
        ordonnance: { select: { id: true, numero: true, date: true, veterinaireNom: true, statut: true } },
      },
      orderBy: { dateDebut: "desc" },
    }),
    prisma.ordonnanceMedicament.findMany({
      where: { medicamentId: id },
      include: {
        ordonnance: { select: { id: true, numero: true, date: true, dateDelivrance: true, veterinaireNom: true, statut: true } },
      },
      orderBy: { ordonnance: { date: "desc" } },
    }),
  ]);

  if (!medicament) notFound();

  const ordonnancesMap = new Map<string, { id: string; numero: string | null; date: string; veterinaireNom: string | null; statut: string }>();
  for (const link of ordonnanceLinks) {
    ordonnancesMap.set(link.ordonnance.id, {
      id: link.ordonnance.id,
      numero: link.ordonnance.numero,
      date: link.ordonnance.date.toISOString(),
      veterinaireNom: link.ordonnance.veterinaireNom,
      statut: link.ordonnance.statut,
    });
  }
  for (const t of traitements) {
    if (t.ordonnance && !ordonnancesMap.has(t.ordonnance.id)) {
      ordonnancesMap.set(t.ordonnance.id, {
        id: t.ordonnance.id,
        numero: t.ordonnance.numero,
        date: t.ordonnance.date.toISOString(),
        veterinaireNom: t.ordonnance.veterinaireNom,
        statut: t.ordonnance.statut,
      });
    }
  }

  const sourcesCollees = ordonnanceLinks.flatMap(ligne => {
    const source = lireCollagePharmacie(ligne.evidenceJson);
    return source && ligne.ordonnance.statut !== "ARCHIVE" ? [{ ...source, ordonnance: ligne.ordonnance, id: ligne.id }] : [];
  });
  const ages = new Set(sourcesCollees.flatMap(source => source.ageMinimalRetenu ? [source.ageMinimalRetenu] : []));

  return (
    <div className="p-4 space-y-4 max-w-2xl md:max-w-3xl mx-auto pb-24">
      <div className="flex items-center gap-3 mt-2">
        <BackButton className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50" iconSize={18} />
        <div className="flex items-center gap-2">
          <Pill size={20} className="text-blue-600" />
          <div><h2 className="text-xl font-bold text-gray-800">{medicament.nom}</h2><p className="text-xs text-gray-500">Médicament</p></div>
        </div>
      </div>

      {sourcesCollees.length > 0 && <section className="space-y-3 rounded-xl bg-white p-4 shadow">
        <h3 className="font-semibold text-gray-800">Conditions d’utilisation · sources</h3>
        <p className="text-sm text-gray-600">Infos relevées sur tes ordonnances. Elles ne modifient pas les doses ni les protocoles de soins.</p>
        {ages.size > 1 && <p role="alert" className="rounded bg-amber-50 p-2 text-sm text-amber-900">Les âges retenus diffèrent selon les ordonnances. Vérifie la source avant de les réutiliser.</p>}
        {sourcesCollees.map(({ id: ligneId, ordonnance, transcription: t, ageMinimalRetenu }) => (
          <details key={ligneId} className="rounded-lg border border-gray-200 p-3">
            <summary className="cursor-pointer text-sm font-medium">
              {ageMinimalRetenu ? `Âge minimal : ${ageMinimalRetenu}` : "Texte importé"} · {ordonnance.numero ?? "Sans numéro"} · {ordonnance.date.toISOString().slice(0, 10).split("-").reverse().join("/")}
            </summary>
            <dl className="mt-2 space-y-1 text-sm">
              <div><dt className="inline font-medium">Libellé lu : </dt><dd className="inline">{t.nom}</dd></div>
              {ordonnance.veterinaireNom && <div><dt className="inline font-medium">Prescripteur : </dt><dd className="inline">{ordonnance.veterinaireNom}</dd></div>}
              {t.presentation && <div><dt className="inline font-medium">Présentation et quantité délivrée : </dt><dd className="inline">{t.quantite ? `${t.quantite} × ` : ""}{t.presentation}</dd></div>}
              {t.lot && <div><dt className="inline font-medium">Lot : </dt><dd className="inline">{t.lot}</dd></div>}
              {(t.viande || t.abats || t.lait) && <div><dt className="inline font-medium">Délais de cette ordonnance : </dt><dd className="inline">viande {t.viande ? `${t.viande} j` : "non renseigné"} · abats {t.abats ? `${t.abats} j` : "non renseigné"} · lait {t.lait ? `${t.lait} j` : "non renseigné"}</dd></div>}
              {t.voie && <div><dt className="inline font-medium">Voie : </dt><dd className="inline">{t.voie}</dd></div>}
              {t.dosePrescrite && <div><dt className="inline font-medium">Posologie de cette ordonnance : </dt><dd className="inline">{t.dosePrescrite}</dd></div>}
              {t.rythme && <div><dt className="inline font-medium">Rythme : </dt><dd className="inline">{t.rythme}</dd></div>}
              {t.precautions && <div><dt className="inline font-medium">Conditions et précautions : </dt><dd className="inline">{t.precautions}</dd></div>}
            </dl>
            <Link href={`/ordonnances/${ordonnance.id}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-green-800 underline">Ouvrir l’ordonnance source</Link>
          </details>
        ))}
      </section>}

      <MedicamentFicheClient
        medicament={{
          id: medicament.id,
          temporaire: medicament.temporaire,
          nom: medicament.nom,
          dci: medicament.dci,
          forme: medicament.forme,
          categorie: medicament.categorie,
          voie: medicament.voie,
          prescriptionRequise: medicament.prescriptionRequise,
          actif: medicament.actif,
          favori: medicament.favori,
          actions: medicament.actions,
          commentaire: medicament.commentaire,
          delaiAttenteViandeJ: medicament.delaiAttenteViandeJ,
          stockActuel: medicament.stockActuel,
          stockUnite: medicament.stockUnite,
          stockSeuilAlert: medicament.stockSeuilAlert,
          delaiAttenteLaitJ: medicament.delaiAttenteLaitJ,
          conservationOuvertureStatut: medicament.conservationOuvertureStatut,
          conservationOuvertureJours: medicament.conservationOuvertureJours,
          conservationOuvertureCondition: medicament.conservationOuvertureCondition,
          conservationOuvertureSource: medicament.conservationOuvertureSource,
          conservationOuvertureNote: medicament.conservationOuvertureNote,
        }}
        preconisations={medicament.preconisations.map((p) => ({
          id: p.id,
          indicationMotif: p.indicationMotif,
          categorieAnimaux: p.categorieAnimaux,
          agePoidsConcerne: p.agePoidsConcerne,
          dose: p.dose,
          unite: p.unite,
          doseBase: p.doseBase,
          voie: p.voie,
          frequence: p.frequence,
          dureeValeur: p.dureeValeur,
          dureeUnite: p.dureeUnite,
          nombreAdministrations: p.nombreAdministrations,
          precautions: p.precautions,
          delaiAttenteViandeJ: p.delaiAttenteViandeJ,
          delaiAttenteLaitTraites: p.delaiAttenteLaitTraites,
          source: p.source,
          statut: p.statut,
          commentaireVerification: p.commentaireVerification,
        }))}
        termes={medicament.termes.map((t) => ({ id: t.id, terme: t.terme, explication: t.explication }))}
        conditionnements={medicament.conditionnements.map((conditionnement) => ({
          id: conditionnement.id,
          quantiteFlacon: conditionnement.quantiteFlacon,
          uniteFlacon: conditionnement.uniteFlacon,
          doses: conditionnement.doses,
          prixFlaconEur: conditionnement.prixFlaconEur,
          conservationOuvertureStatut: conditionnement.conservationOuvertureStatut,
          conservationOuvertureJours: conditionnement.conservationOuvertureJours,
          conservationOuvertureCondition: conditionnement.conservationOuvertureCondition,
          conservationOuvertureSource: conditionnement.conservationOuvertureSource,
          conservationOuvertureNote: conditionnement.conservationOuvertureNote,
        }))}
        ordonnances={Array.from(ordonnancesMap.values())}
        historique={traitements.map((t) => ({
          id: t.id,
          delaisInconnus: delaisInconnus({...t,medicament}),
          delaisOrdonnance: medicament.actif && !medicament.temporaire ? proposerDelaisOrdonnanceActe({ ...t, medicament }, ordonnanceLinks) : null,
          animalNutrav: t.animal.nutrav,
          animalNom: t.animal.nobovi,
          dateDebut: t.dateDebut.toISOString(),
          dose: t.dose,
          uniteDosage: t.uniteDosage,
          voie: t.voie,
          motif: t.motif,
          statut: t.statut,
        }))}
      />
    </div>
  );
}
