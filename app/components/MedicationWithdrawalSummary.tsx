import { formatDelai } from "@/lib/withdrawal";
import type { DelaisRepris } from "@/lib/withdrawal-prefill";

export default function MedicationWithdrawalSummary({ delais }: { delais: DelaisRepris }) {
 return <section aria-label="Délais d’attente retenus" className="rounded-lg border border-gray-200 bg-white p-2.5 space-y-1.5 text-sm">
   <h4 className="text-xs font-semibold text-gray-600">Délais d’attente</h4>
   <div className="grid grid-cols-2 gap-2">
     <p className="font-semibold">Viande : <span className={delais.viande === null ? "text-amber-800" : "text-gray-900"}>{formatDelai(delais.viande)}</span></p>
     <p className="font-semibold">Lait : <span className={delais.lait === null ? "text-amber-800" : "text-gray-900"}>{formatDelai(delais.lait)}</span></p>
   </div>
   {delais.sourceReference && <p className="text-xs text-gray-600">Repris de la préconisation validée.</p>}
   {delais.laitTraites != null && delais.laitTraites > 0 && <p className="text-xs text-amber-900">Référence lait : {delais.laitTraites} traite(s). Pas de conversion automatique en jours.</p>}
   {delais.conflit && <p role="alert" className="text-xs font-semibold text-amber-900">Délais divergents entre la fiche et la préconisation : à vérifier avant utilisation.</p>}
   {(delais.viande === null || delais.lait === null) && <p className="text-xs text-amber-900">Un délai non renseigné n’est pas un délai nul.</p>}
 </section>;
}
