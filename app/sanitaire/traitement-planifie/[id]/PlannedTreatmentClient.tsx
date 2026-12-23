"use client";
import NouvelEvenementForm from "@/app/sanitaire/nouvel-evenement/NouvelEvenementForm";

export default function PlannedTreatmentClient({animalId, nutrav, nom, eventId, label, medicamentId, returnTo,echeance}:{animalId:string;nutrav:string;nom:string|null;eventId:string;label:string;medicamentId?:string;returnTo:string;echeance:string}) {
  return <NouvelEvenementForm presetPlannedAction={{events:[{eventId,animal:{id:animalId,nutrav,nom},echeance}],label,medicamentId,returnTo}} />;
}
