export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { deploymentEnvironment } from "@/lib/database-guard";
import { prisma } from "@/lib/prisma";
import { relireEcheanceVaccinale } from "@/lib/animal-vaccine-shortcut";
import { safeReturnTo } from "@/lib/origin-navigation";
import NouvelEvenementForm from "./NouvelEvenementForm";
import { getPreparationsVaccinales } from "@/lib/vaccine-preparation-data";
import type { VaccinationSessionPreset } from "@/lib/vaccination-session";

import BackButton from "@/app/components/BackButton";
interface PageProps {
  searchParams: Promise<{ animal?: string; animaux?: string; medicament?: string; protocole?: string; vaccination?: string; ficheSanitaire?: string; etape?: string; debut?: string; fin?: string; returnTo?: string }>;
}

export default async function NouvelEvenementPage({ searchParams }: PageProps) {
  const { animal, animaux, medicament, protocole, vaccination, ficheSanitaire, etape, debut, fin, returnTo } = await searchParams;
  if (ficheSanitaire) {
    const env = deploymentEnvironment(process.env);
    if ((env !== "lab" && env !== "local") || animal !== "0555" || (ficheSanitaire !== "vaccin" && ficheSanitaire !== "traitement")) notFound();
    const cible = await prisma.animal.findUnique({
      where: { nutrav: animal },
      select: { id: true, sexbov: true, statut: true },
    });
    if (!cible || cible.sexbov !== "F" || cible.statut !== "ACTIF") notFound();

    const retour = safeReturnTo(returnTo ?? null);
    // Le même formulaire sert depuis Résumé et depuis le carnet Santé de la fiche test.
    const retourFiche = retour && /^\/troupeau\/0555\?onglet=(identite|sante)(?=[&#]|$)/.test(retour)
      ? retour : "/troupeau/0555#actions-essentielles";
    const vaccin = ficheSanitaire === "vaccin";
    function param(valeur: unknown): valeur is string { return typeof valeur === "string" && valeur.length > 0 && valeur.length <= 180; }
    const trouve = vaccin && param(protocole) && param(etape) && param(medicament) && param(debut) && param(fin)
      ? await relireEcheanceVaccinale({ nutrav: animal, protocole, etape, medicament, debut, fin }) : null;
    const produit = !vaccin && param(medicament)
      ? await prisma.medicament.findFirst({ where: { id: medicament, actif: true, categorie: { not: "VACCIN" } }, select: { id: true } })
      : null;

    return (
      <div className="mx-auto max-w-2xl space-y-3 p-4 pb-24">
        <Link href={retourFiche} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-800 underline">Retour à la fiche {animal}</Link>
        <h2 className="text-xl font-bold text-gray-800">{vaccin ? "Enregistrer le vaccin" : "Enregistrer un traitement"}</h2>
        {vaccin && !trouve ? (
          <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            Cette échéance a changé ou n’est plus disponible. Retourne sur la fiche pour vérifier le planning.
          </p>
        ) : <NouvelEvenementForm
          presetNutrav={animal}
          presetMedicamentId={trouve?.preset.medicamentId ?? produit?.id}
          presetVaccination={trouve?.preset}
          raccourciFiche={{ animalId: cible.id, etapeLabel: trouve?.etapeLabel, retourFiche, echeance: trouve?.cible, decisionKey: trouve?.decisionKey }}
        />}
      </div>
    );
  }
  const presetNutravs = animaux?.split(",").map((nutrav) => nutrav.trim()).filter(Boolean);
  let presetVaccination: VaccinationSessionPreset | undefined;
  if (vaccination === "1" && protocole && presetNutravs?.length) {
    const groupe = (await getPreparationsVaccinales()).find((item) => item.protocoleId === protocole);
    const demandes = new Set(presetNutravs);
    const lignes = groupe?.lignes.filter((ligne) => demandes.has(ligne.nutrav)) ?? [];
    const medicamentId = groupe?.medicamentId || medicament;
    if (groupe && medicamentId && lignes.length === demandes.size) {
      presetVaccination = {
        protocoleId: groupe.protocoleId,
        vaccin: groupe.vaccin,
        medicamentId,
        voie: lignes[0]?.voie === "À renseigner" ? "" : lignes[0]?.voie ?? "",
        dose: lignes[0]?.doseValeur ?? null,
        uniteDosage: lignes[0]?.doseUnite ?? null,
        animaux: lignes.map((ligne) => ({
          animalId: ligne.animalId,
          nutrav: ligne.nutrav,
          etapeProtocoleId: ligne.etapeProtocoleId,
          gestationId: ligne.gestationId,
          typeInjection: ligne.typeInjection,
        })),
      };
    }
  }

  return (
    <div className="p-4 pb-24 max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <BackButton className="p-2 bg-white rounded-lg shadow text-gray-500 hover:bg-gray-50" iconSize={18} />
        <h2 className="text-xl font-bold text-gray-800">Nouvel événement sanitaire</h2>
      </div>

      <NouvelEvenementForm presetNutrav={animal} presetNutravs={presetNutravs} presetMedicamentId={medicament} presetVaccination={presetVaccination} />
    </div>
  );
}
