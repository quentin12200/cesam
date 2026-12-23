import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";
import { matchPlannedMedication, plannedMedicationName } from "@/lib/planned-action-medication";
import { safeReturnTo } from "@/lib/origin-navigation";
import NouvelEvenementForm from "../nouvel-evenement/NouvelEvenementForm";

export const dynamic = "force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{actions?:string; returnTo?:string}>}) {
  const params=await searchParams;
  const retour = safeReturnTo(params.returnTo ?? null) ?? "/accueil-v4";
  const demandes=typeof params.actions==="string"?[...new Set(params.actions.split(",").filter(Boolean))]:[];
  const tropNombreux=demandes.length>200;
  const ids=tropNombreux?[]:demandes;
  const [events,medicaments]=await Promise.all([
    prisma.evenementSanitaire.findMany({where:{id:{in:ids}},select:{id:true,type:true,categorie:true,date:true,resolu:true,animal:{select:{id:true,nutrav:true,nobovi:true,statut:true}},_count:{select:{traitements:true}}},orderBy:{date:"asc"}}),
    prisma.medicament.findMany({where:{actif:true},select:{id:true,nom:true}}),
  ]);
  const valides=events.filter(e=>!e.resolu&&e.animal.statut==="ACTIF"&&isPlannedEchoAction(e)&&plannedMedicationName(e.type)!=="a reverifier");
  const memeType=valides.every(e=>plannedMedicationName(e.type)===plannedMedicationName(valides[0]?.type??""));
  const uniques=new Set(valides.map(e=>e.animal.id)).size===valides.length;
  const med=valides.length&&memeType?matchPlannedMedication(valides[0].type,medicaments):null;
  return <main className="mx-auto max-w-2xl space-y-3 p-4 pb-24">
    <Link href={retour} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-green-800">‹ {retour === "/accueil-v4" ? "Ma journée" : "Retour"}</Link>
    <h1 className="text-xl font-bold text-green-950">Nouvel événement sanitaire</h1>
    {!valides.length||!memeType||!uniques?<p role="alert" className="rounded-xl border bg-white p-3">{tropNombreux?"La préparation contient plus de 200 actions. Reviens à Ma journée pour ouvrir les lots séparés.":"Ces actions ne sont plus disponibles ensemble. Reviens à Ma journée pour actualiser."}</p>:<>
      {valides.length!==ids.length&&<p className="rounded-lg bg-amber-50 p-2 text-sm">Les actions déjà réalisées ou indisponibles ont été retirées.</p>}
      {!med&&<p className="rounded-lg bg-amber-50 p-2 text-sm">Choisis le médicament dans la pharmacie : aucun produit unique n’a été identifié.</p>}
      {valides.some(e=>e._count.traitements>0)&&<p className="rounded-lg bg-amber-50 p-2 text-sm">Un traitement est déjà lié à une action ; vérifie les animaux avant de valider.</p>}
      <NouvelEvenementForm presetPlannedAction={{events:valides.map(e=>({eventId:e.id,echeance:new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris"}).format(e.date),animal:{id:e.animal.id,nutrav:e.animal.nutrav,nom:e.animal.nobovi}})),label:valides[0].type,returnTo:retour,medicamentId:med?.id}} />
    </>}
  </main>;
}
