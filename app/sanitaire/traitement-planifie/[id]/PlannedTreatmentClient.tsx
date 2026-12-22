"use client";
import NouvelEvenementForm from "@/app/sanitaire/nouvel-evenement/NouvelEvenementForm";

export default function PlannedTreatmentClient({animalId, nutrav, nom, eventId, label, medicamentId, returnTo}:{animalId:string;nutrav:string;nom:string|null;eventId:string;label:string;medicamentId?:string;returnTo:string}) {
  return <NouvelEvenementForm presetPlannedAction={{eventId, animal:{id:animalId,nutrav,nom}, label, medicamentId, returnTo}} />;
}
