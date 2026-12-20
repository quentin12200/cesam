import type { MedicamentOption } from "./MedicamentPicker";
import { fichePosologieIncoherente, lirePosologiePratique } from "@/lib/posologie-soin";
import { formatVoie } from "@/lib/medicament-categories";

export default function PosologieSoin({ medicament, simulation = false, titre = "Posologie du médicament" }: { medicament: MedicamentOption; simulation?: boolean; titre?: string }) {
  const valeurs = [...medicament.preconisations].sort((a, b) => Number(b.statut === "VALIDE") - Number(a.statut === "VALIDE"));
  return (
    <section aria-label={titre} className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-slate-900">
      <p className="font-semibold">{titre}</p>
      {fichePosologieIncoherente(medicament) ? <p role="alert" className="font-semibold text-red-800">Substance active incohérente ou manquante : vérifie la fiche et la prescription avant utilisation.</p> : valeurs.length ? <ul className="space-y-2">
        {valeurs.map(p => {
          const dose = lirePosologiePratique(p);
          const rythme = [p.frequence, p.dureeValeur != null && p.dureeUnite ? `Durée : ${p.dureeValeur} ${p.dureeUnite.toLowerCase()}` : null, p.nombreAdministrations != null ? `${p.nombreAdministrations} administration(s)` : null].filter(Boolean).join(" · ");
          return <li key={p.id} className="rounded border border-blue-100 bg-white px-2.5 py-2">
            <p className="font-semibold">{dose ?? "Dose de produit non renseignée"}{p.voie && <span className="font-normal"> · {formatVoie(p.voie)}</span>}</p>
            {(p.indicationMotif || p.categorieAnimaux || p.agePoidsConcerne) && <p>{[p.indicationMotif, p.categorieAnimaux, p.agePoidsConcerne].filter(Boolean).join(" · ")}</p>}
            {rythme && <p>{rythme}</p>}
            {(p.statut !== "VALIDE" || !dose || !p.voie) && <p className="font-medium text-amber-900">À vérifier sur l’ordonnance ou la notice du produit.</p>}
            {p.precautions && <p className="text-xs">{p.precautions}</p>}
          </li>;
        })}
      </ul> : <p>Aucune posologie pratique renseignée. Vérifie l’ordonnance ou la notice du produit.</p>}
      <details className="text-xs">
        <summary className="cursor-pointer py-1 font-medium text-blue-900">Délais d’attente et fiche pharmacie</summary>
        <p>Viande : {medicament.delaiAttenteViandeJ === -1 ? "Interdit" : medicament.delaiAttenteViandeJ ?? "?"} j · Lait : {medicament.delaiAttenteLaitJ === -1 ? "Interdit" : medicament.delaiAttenteLaitJ ?? "?"} j</p>
        {valeurs.filter(p => p.delaiAttenteViandeJ != null || p.delaiAttenteLaitTraites != null).map(p => <p key={p.id}>{p.indicationMotif || formatVoie(p.voie) || "Posologie"} : viande {p.delaiAttenteViandeJ ?? "?"} j · lait {p.delaiAttenteLaitTraites ?? "?"} traites</p>)}
        {!simulation && <a className="mt-1 inline-block font-semibold text-blue-900 underline" href={`/pharmacie/${medicament.id}`} target="_blank" rel="noopener noreferrer">Voir la fiche pharmacie</a>}
      </details>
    </section>
  );
}
