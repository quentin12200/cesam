import Link from "next/link";
import { notFound } from "next/navigation";
import { chargerGrilleVaccinale } from "@/lib/vaccine-grid-data";
import { extraireActionsPrevues } from "@/lib/vaccine-grid";
import type { ActionAgenda } from "@/lib/vaccine-agenda";
import { jourVaccinAccueil } from "@/lib/vaccine-home-summary";
import ApercuVaccinsAgenda from "./ApercuVaccinsAgenda";
export const dynamic = "force-dynamic";
export default async function Page() {
 if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "labo") notFound();
 let actions: ActionAgenda[];
 try {
  const { grille } = await chargerGrilleVaccinale();
  actions = extraireActionsPrevues(grille).map(a => ({animalId:a.animalId,nutrav:a.nutrav,nom:null,medicamentId:a.medicamentId,medicamentNom:a.medicamentNom,protocoleId:a.protocoleId,etapeId:a.etapeId,etapeLabel:a.etapeLabel,typeEtape:a.typeEtape,statut:a.statut,dateMin:a.dateMin.toISOString(),dateMax:a.dateMax.toISOString(),dateVelageReference:a.dateVelageReference?.toISOString() ?? null}));
 } catch {
  return <main className="mx-auto max-w-3xl p-4"><h1 className="text-xl font-bold">Aperçu VACCINS · Lab</h1><p role="alert">La grille vaccinale du Lab est indisponible. Aucun résultat n’a été produit.</p><Link className="underline" href="/sanitaire/vaccins">Retour au tableau vaccinal</Link></main>;
 }
 return <main className="mx-auto max-w-3xl space-y-4 p-4">
  <Link className="text-sm underline" href="/sanitaire/vaccins">← Tableau vaccinal</Link>
  <h1 className="text-2xl font-bold text-emerald-950">Aperçu VACCINS</h1>
  <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><strong>LAB · Aperçu seulement</strong><br/>Données de test et choix enregistrés sur cet appareil. Rien n’est envoyé à Google Agenda ni enregistré ici. Cet aperçu ne sera pas une source fiable de synchronisation tant que les annulations ne seront pas partagées entre tous les appareils.</p>
  <ApercuVaccinsAgenda actions={actions} aujourdHui={jourVaccinAccueil(new Date())}/>
 </main>;
}
