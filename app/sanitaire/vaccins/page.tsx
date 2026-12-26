export const dynamic = "force-dynamic";

import Link from "next/link";
import AlerteVaccinale from "@/app/components/AlerteVaccinale";
import { PackageOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCategorie } from "@/lib/utils";
import { getPreparationsVaccinales } from "@/lib/vaccine-preparation-data";
import { unifierActesVaccinaux } from "@/lib/vaccine-acts";
import { construireGrilleVaccinale, extraireActionsPrevues, type AnimalGrille } from "@/lib/vaccine-grid";
import type { StatutProtocoleVaccinal } from "@/lib/vaccine-planner";
import { dosePharmacieValidee } from "@/lib/vaccine-administration";
import { readGridProtocols, projectGridProtocols } from "@/lib/vaccine-grid-protocols";
import PreparationVaccinCard from "./PreparationVaccinCard";
import TableauVaccinal from "./TableauVaccinal";
import { chargerGrilleVaccinale } from "@/lib/vaccine-grid-data";
import { correspondFocusVaccin,type FocusVaccin } from "@/lib/vaccine-home-focus.mjs";
import { ecartJoursVaccin,jourVaccinAccueil } from "@/lib/vaccine-home-summary";
import { cleAnnulation } from "@/lib/vaccine-dismissal";

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });

function achatConseille(achats: Array<{ doses: number; nombre: number }>, perte: number, conservationConnue: boolean): string {
  if (achats.length === 0) return "Aucun achat nécessaire";
  const formats = achats.map((achat) => `${achat.nombre} × ${achat.doses} doses`).join(" + ");
  if (perte <= 0) return formats;
  return `${formats} · ${perte} dose(s) ${conservationConnue ? "restante(s)" : "perdue(s)"}`;
}

export default async function VaccinsPage({searchParams}: {searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const params=await searchParams;
  const lire=(k:string)=>typeof params[k]==="string"?params[k] as string:undefined;
  const type=lire("focus");
  const cible = lire("origine")==="accueil-v4" && (type==="all"||type==="jour"||type==="aujourdhui"||type==="RAPPEL_RETARD"||type==="RAPPEL"||type==="PRETS"||type==="FIN_PROCHE") ? {type,vaccin:lire("vaccin"),jour:Number(lire("jour")??"0"),libelle:lire("echeance")} satisfies FocusVaccin : null;
  const [groupes,{grille,animauxGrille,alertesVaccinales}]=await Promise.all([getPreparationsVaccinales(),chargerGrilleVaccinale()]);
  const actionsPrevues = extraireActionsPrevues(grille).map((action) => ({
    animalId: action.animalId,
    nutrav: action.nutrav,
    nom: action.nom,
    medicamentId: action.medicamentId,
    medicamentNom: action.medicamentNom,
    protocoleId: action.protocoleId,
    etapeId: action.etapeId,
    etapeLabel: action.etapeLabel,
    typeEtape: action.typeEtape,
    statut: action.statut,
    dateMin: action.dateMin.toISOString(),
    dateMax: action.dateMax.toISOString(),
    dateVelageReference: action.dateVelageReference?.toISOString() ?? null,
  }));

  const jour=jourVaccinAccueil(new Date());
  const cibles=cible?actionsPrevues.filter(a=>correspondFocusVaccin({vaccin:a.medicamentNom,rappel:a.typeEtape==="ENTRETIEN"||/\b(?:rappel|primo\s*2)\b/i.test(a.etapeLabel),debut:ecartJoursVaccin(new Date(a.dateMin),jour),fin:ecartJoursVaccin(new Date(a.dateMax),jour),lieVelage:!!a.dateVelageReference},cible)):[];
  const focus=cible?{vaccin:cible.vaccin,titre:cible.vaccin??"Tous les vaccins",detail:cible.libelle??(cible.type==="RAPPEL_RETARD"?"Fenêtres dépassées · à vérifier":cible.type==="RAPPEL"?"Rappels":cible.type==="FIN_PROCHE"?"Fin de fenêtre d’ici 3 jours":cible.type==="PRETS"?"Prêts à vacciner":"Échéances sélectionnées"),actions:cibles.map(a=>({animalId:a.animalId,etapeId:a.etapeId,dateMin:a.dateMin,dateMax:a.dateMax,cle:cleAnnulation(a)}))}:null;
  return (
    <main className="mx-auto max-w-6xl space-y-3 p-3 pb-24">
      <header><h1 className="text-xl font-black text-gray-900">Tableau vaccinal</h1></header>
      <AlerteVaccinale alertes={alertesVaccinales} lien={false}/>
      <TableauVaccinal alertesVaccinales={alertesVaccinales} key={cible?JSON.stringify(cible):"complet"} focusAccueil={focus} actionsPrevues={actionsPrevues} blocs={grille.blocs} lignes={grille.lignes.map((ligne) => ({
        ...ligne,
        categorie: animauxGrille.find((animal) => animal.id === ligne.animalId)?.categorie ?? "",
        actes: ligne.actes.map((acte) => ({ ...acte, date: acte.date.toISOString() })),
        cellules: Object.fromEntries(Object.entries(ligne.cellules).map(([cle, cellule]) => [cle, {
          ...cellule,
          date: cellule.date ? cellule.date.toISOString() : null,
          actes: cellule.actes.map((acte) => ({ ...acte, date: acte.date.toISOString() })),
          prochaine: cellule.prochaine ? { ...cellule.prochaine, date: cellule.prochaine.date.toISOString(), fenetre: { debut: cellule.prochaine.fenetre.debut.toISOString(), fin: cellule.prochaine.fenetre.fin.toISOString() } } : null,
          fenetre: cellule.fenetre ? { debut: cellule.fenetre.debut.toISOString(), fin: cellule.fenetre.fin.toISOString() } : null,
          historiquesAValider: cellule.historiquesAValider.map((historique) => ({ ...historique, date: historique.date.toISOString() })),
        }])),
      }))} />
      {groupes.length === 0 && <section className="rounded-xl bg-white p-8 text-center text-sm text-gray-500 shadow-sm">Aucun protocole vaccinal actif.</section>}
      <details className="rounded-2xl bg-white p-4 shadow-sm">
        <summary className="cursor-pointer font-bold text-gray-900">Préparer une séance de vaccination</summary>
        <Link href="/config/protocoles?returnTo=%2Fsanitaire%2Fvaccins" className="mt-3 inline-block text-sm font-semibold text-green-800 underline">Modifier les protocoles</Link>
        <div className="mt-4 space-y-4">
          {groupes.map((groupe) => <PreparationVaccinCard key={groupe.protocoleId} groupe={{
            ...groupe,
            lignes: groupe.lignes.map((ligne) => ({ ...ligne, dateMin: ligne.dateMin.toISOString(), dateMax: ligne.dateMax.toISOString() })),
            flacons: { ...groupe.flacons, prochaineLimite: groupe.flacons.prochaineLimite?.toISOString() ?? null },
          }} />)}
        </div>
      <section id="stock" className="mt-4 rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 font-bold text-gray-900"><PackageOpen size={18} /> Stock / flacons</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {groupes.map((groupe) => (
            <div key={groupe.protocoleId} className="rounded-xl border p-3 text-sm">
              <b>{groupe.vaccin}</b>
              <dl className="mt-2 grid grid-cols-2 gap-1 text-xs">
                <dt className="text-gray-500">Stock Pharmacie</dt><dd className="text-right font-semibold">{groupe.stockPharmacie}</dd>
                <dt className="text-gray-500">Flacons ouverts</dt><dd className="text-right font-semibold">{groupe.flacons.ouverts}</dd>
                <dt className="text-gray-500">Doses restantes</dt><dd className="text-right font-semibold">{groupe.flacons.dosesRestantes}</dd>
                <dt className="text-gray-500">Prochaine limite</dt><dd className="text-right font-semibold">{groupe.flacons.prochaineLimite ? dateCourte.format(groupe.flacons.prochaineLimite) : "—"}</dd>
                <dt className="text-gray-500">Besoin maintenant</dt><dd className="text-right font-semibold">{groupe.dosesNecessaires} doses</dd>
                <dt className="text-gray-500">Achat conseillé</dt><dd className="text-right font-semibold">{groupe.conditionnementRenseigne ? achatConseille(groupe.flacons.achats, groupe.flacons.perte, groupe.flacons.conservationConnue) : "Impossible de calculer — conditionnement non renseigné"}</dd>
              </dl>
            </div>
          ))}
        </div>
      </section>
      </details>
    </main>
  );
}
