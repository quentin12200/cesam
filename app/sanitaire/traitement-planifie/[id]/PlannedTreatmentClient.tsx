"use client";
import { useRouter } from "next/navigation";
import TraitementForm from "@/app/troupeau/[nutrav]/TraitementForm";

export default function PlannedTreatmentClient({animalId, eventId, medicamentId, returnTo}:{animalId:string;eventId:string;medicamentId?:string;returnTo:string}) {
  const router = useRouter();
  return <TraitementForm animalId={animalId} evenementId={eventId} initialMedicamentId={medicamentId}
    plannedAction onClose={() => router.replace(returnTo)} />;
}
