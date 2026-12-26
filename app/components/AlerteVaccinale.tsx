import Link from 'next/link';
import type { AlerteVaccinale as Alerte } from '@/lib/vaccine-safety';

/** Alerte immédiatement visible, sans compteur masqué derrière un bouton Détails. */
export default function AlerteVaccinale({alertes,lien=true}: {alertes: Alerte[];lien?:boolean}) {
  const urgentes=alertes.filter(a=>a.motif!=='TRACE_MANQUANTE'&&a.motif!=='A_PREVOIR');
  if(!urgentes.length)return null;
  const groupes=new Map<string,Map<string,Set<string>>>();
  for(const a of urgentes){
    const statut=a.motif==='FIN_PROCHE'?'Fin de fenêtre':a.velage?'Vêlage · trace à vérifier':a.motif==='RETARD'?'En retard':'À vérifier';
    const parStatut=groupes.get(a.vaccin)??new Map<string,Set<string>>();
    const numeros=parStatut.get(statut)??new Set<string>();numeros.add(a.nutrav);parStatut.set(statut,numeros);groupes.set(a.vaccin,parStatut);
  }
  return <section aria-label="Alertes vaccinales urgentes" id="alertes-vaccinales" className="mb-3 rounded-xl border-2 border-red-700 bg-red-50 p-3 text-red-950">
    <h2 className="text-base font-black text-red-800">⚠ Vaccins : {new Set(urgentes.map(a=>a.animalId)).size} animaux à vérifier en priorité</h2>
    <div className="mt-1 space-y-1">{[...groupes].map(([vaccin,statuts])=><div key={vaccin} className="border-t border-red-200 pt-1 text-sm"><b>{vaccin}</b>{[...statuts].map(([statut,numeros])=><div key={statut}><span className="font-bold">{statut} ({numeros.size}) :</span> <span className="font-mono font-semibold">{[...numeros].sort().join(' · ')}</span></div>)}</div>)}</div>
    {lien&&<Link href="/sanitaire/vaccins?origine=accueil-v4&focus=all" className="mt-2 block rounded-lg bg-red-800 px-3 py-2 text-center text-sm font-bold text-white">Voir le tableau vaccinal complet →</Link>}
    <p className="mt-1 text-xs">Une alerte signale un contrôle nécessaire, pas une injection à faire hors fenêtre.</p>
  </section>;
}
