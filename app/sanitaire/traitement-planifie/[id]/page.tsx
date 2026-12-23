import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { safeReturnTo } from "@/lib/origin-navigation";
import { isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";
import { matchPlannedMedication } from "@/lib/planned-action-medication";
import PlannedTreatmentClient from "./PlannedTreatmentClient";

export const dynamic = "force-dynamic";
export default async function PlannedTreatmentPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{returnTo?:string}>}) {
  const [{id},query] = await Promise.all([params,searchParams]);
  const event = await prisma.evenementSanitaire.findUnique({
    where:{id}, select:{id:true,type:true,categorie:true,date:true,resolu:true,_count:{select:{traitements:true}},animal:{select:{id:true,nutrav:true,nobovi:true,statut:true}}},
  });
  if (!event || !isPlannedEchoAction(event)) notFound();
  const cowPath = "/troupeau/" + encodeURIComponent(event.animal.nutrav);
  const returnTo = safeReturnTo(typeof query.returnTo === "string" ? query.returnTo : null) ?? cowPath + "#actions-essentielles";
  const canRecord = !event.resolu && event.animal.statut === "ACTIF";
  const medicine = canRecord ? matchPlannedMedication(event.type, await prisma.medicament.findMany({
    where:{actif:true},select:{id:true,nom:true},
  })) : null;
  return <main className="mx-auto max-w-2xl space-y-3 p-4 pb-24">
    <Link href={returnTo} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-green-800"><ArrowLeft size={18}/> Retour à la fiche</Link>
    <header>
      <h1 className="text-xl font-bold text-green-950">Nouvel événement sanitaire</h1>

    </header>
    {canRecord ? <>
      {event._count.traitements > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Un traitement est déjà lié à cette action. Vérifie avant d’en enregistrer un autre.</p>}
      {!medicine && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Choisis le médicament dans la pharmacie : aucun produit unique n’a été identifié.</p>}
      <PlannedTreatmentClient echeance={new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris"}).format(event.date)} animalId={event.animal.id} nutrav={event.animal.nutrav} nom={event.animal.nobovi} eventId={event.id} label={event.type + " · échéance du " + event.date.toLocaleDateString("fr-FR",{timeZone:"Europe/Paris"})} medicamentId={medicine?.id} returnTo={returnTo}/>
    </> : <p className="rounded-xl border bg-white p-3 text-sm">{event.resolu ? "Cette action est déjà réalisée." : "Cet animal n’est plus présent."}</p>}
  </main>;
}
