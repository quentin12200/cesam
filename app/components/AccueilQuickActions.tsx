"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AnimalPickerModal from "@/app/sanitaire/nouvel-evenement/AnimalPickerModal";
import type { AnimalOption } from "@/app/sanitaire/nouvel-evenement/AnimalPicker";
import AccueilShortcuts from "@/app/components/AccueilShortcuts";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import { useReproductionModal } from "@/app/components/ReproductionModalProvider";

export type ActionRapide = "chaleur" | "saillie" | "evenement";

interface Groupe {
  id: string;
  nom: string;
}

/** Choix des animaux puis ouverture du bon formulaire (chaleur, saillie/IA ou
 *  événement sanitaire). Partagé par les raccourcis de l'accueil et le bouton
 *  « Noter » du menu. */
export function useActionRapide() {
  const router = useRouter();
  const { hrefWithOrigin } = useOriginNavigation();
  const { openReproductionModal } = useReproductionModal();
  const [action, setAction] = useState<ActionRapide | null>(null);
  const [selection, setSelection] = useState<AnimalOption[]>([]);
  const [groupes, setGroupes] = useState<Groupe[]>([]);
  const [groupesCharges, setGroupesCharges] = useState(false);

  function ouvrir(actionChoisie: ActionRapide) {
    setAction(actionChoisie);
    setSelection([]);
    if (!groupesCharges) {
      setGroupesCharges(true);
      fetch("/api/groupes")
        .then((response) => response.json())
        .then((data: Groupe[]) => setGroupes(data))
        .catch(() => setGroupes([]));
    }
  }

  function continuer(animaux: AnimalOption[]) {
    setSelection(animaux);
    if (!action || animaux.length === 0) return;

    setAction(null);
    if (action === "evenement") {
      const nutravs = animaux.map((animal) => animal.nutrav).join(",");
      router.push(hrefWithOrigin(`/sanitaire/nouvel-evenement?animaux=${encodeURIComponent(nutravs)}`));
      return;
    }

    openReproductionModal({
      action,
      animals: animaux.map((animal) => ({
        id: animal.id,
        nutrav: animal.nutrav,
        nom: animal.nom,
      })),
    });
  }

  const picker = action ? (
    <AnimalPickerModal
      selected={selection}
      onChange={continuer}
      onClose={() => setAction(null)}
      groupes={groupes}
      sexeImpose={action === "evenement" ? undefined : "F"}
    />
  ) : null;

  return { ouvrir, picker };
}

export default function AccueilQuickActions() {
  const { ouvrir, picker } = useActionRapide();

  return (
    <>
      <AccueilShortcuts onAction={ouvrir} />
      {picker}
    </>
  );
}
