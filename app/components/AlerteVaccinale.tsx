import Link from 'next/link';
import type { AlerteVaccinale as Alerte } from '@/lib/vaccine-safety';

const nomTableau = (vaccin: string) => vaccin === 'Cryptium' ? 'BOVILIS CRYPTIUM' : vaccin === 'Rotavec' ? 'ROTAVEC CORONA' : vaccin;
const lienVaccin = (vaccin: string, historique=false) => `/sanitaire/vaccins?${new URLSearchParams({origine:'accueil-v4',focus:historique?'historique':'all',vaccin:nomTableau(vaccin)})}`;

/** Retards et fins de fenêtre actuels immédiatement visibles. Les contrôles historiques
 * restent accessibles dans le même tableau, sans les confondre avec des soins à faire. */
export default function AlerteVaccinale({alertes,lien=true}: {alertes: Alerte[];lien?:boolean}) {
  const urgentes=alertes.filter(a=>!a.velage&&(a.motif==='RETARD'||a.motif==='FIN_PROCHE'));
  const controles=alertes.filter(a=>a.motif==='VELAGE_SANS_TRACE'||a.motif==='A_VERIFIER'||a.motif==='HORS_FENETRE');
  const controlesPasses=controles.filter(a=>!!a.velage);
  const controlesActuels=controles.filter(a=>!a.velage);
  if(!urgentes.length&&!controles.length)return null;
  const groupes=new Map<string,Map<string,Set<string>>>();
  for(const a of urgentes){
    const statut=a.motif==='FIN_PROCHE'?'Fin de fenêtre':'En retard';
    const parStatut=groupes.get(a.vaccin)??new Map<string,Set<string>>();
    const numeros=parStatut.get(statut)??new Set<string>();numeros.add(a.nutrav);parStatut.set(statut,numeros);groupes.set(a.vaccin,parStatut);
  }
  const parVaccin = new Map<string,Set<string>>();
  for(const a of controlesActuels){const ids=parVaccin.get(a.vaccin)??new Set<string>();ids.add(a.animalId);parVaccin.set(a.vaccin,ids)}
  return <section aria-label="Alertes vaccinales urgentes" id="alertes-vaccinales" className={`mb-3 rounded-xl border p-3 ${urgentes.length?'border-red-700 bg-red-50 text-red-950':'border-amber-500 bg-amber-50 text-amber-950'}`}>
    {urgentes.length>0&&<><h2 className="text-base font-black text-red-800">⚠ Vaccins : {new Set(urgentes.map(a=>a.animalId)).size} animaux en retard ou en fin de fenêtre</h2>
    <div className="mt-1 space-y-1">{[...groupes].map(([vaccin,statuts])=><div key={vaccin} className="border-t border-red-200 pt-1 text-sm"><Link href={lienVaccin(vaccin)} className="font-black underline">{vaccin} →</Link>{[...statuts].map(([statut,numeros])=><div key={statut}><span className="font-bold">{statut} ({numeros.size}) :</span> <span className="font-mono font-semibold">{[...numeros].sort().join(' · ')}</span></div>)}</div>)}</div></>}
    {controlesActuels.length>0&&<div className="mt-2 border-t border-amber-200 pt-2 text-xs text-amber-950"><b>Traces / calculs à vérifier (distincts des retards) :</b> {[...parVaccin].map(([vaccin,ids])=><Link className="ml-1 inline-block font-semibold underline" key={vaccin} href={lienVaccin(vaccin)}>{vaccin} {ids.size} →</Link>)}</div>}
    {controlesPasses.length>0&&<div className="mt-1 text-xs text-amber-950"><b>Vêlages passés à vérifier :</b> {[...new Set(controlesPasses.map(a=>a.vaccin))].map(vaccin=><Link className="ml-1 inline-block font-semibold underline" key={vaccin} href={lienVaccin(vaccin,true)}>{vaccin} {new Set(controlesPasses.filter(a=>a.vaccin===vaccin).map(a=>a.animalId)).size} →</Link>)}</div>}
    {lien&&<Link href="/sanitaire/vaccins?origine=accueil-v4&focus=all" className="mt-2 inline-block text-xs font-bold underline">Tous les vaccins →</Link>}
    <p className="mt-1 text-xs">Une alerte signale un contrôle nécessaire, pas une injection à faire hors fenêtre.</p>
  </section>;
}
