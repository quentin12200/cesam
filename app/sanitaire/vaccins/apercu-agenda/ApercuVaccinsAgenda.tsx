"use client";
import { useEffect, useState } from "react";
import type { ActionAgenda } from "@/lib/vaccine-agenda";
import { cleEcheance, stockageEcheances } from "@/lib/vaccine-agenda-decisions";
import { projeterAgendaVaccins } from "@/lib/vaccine-calendar-projection.mjs";
type Decision = {statut:"ACTIVE"} | {statut:"ANNULEE"} | {statut:"REPORTEE";jusquAu:string};
type Evenement = ReturnType<typeof projeterAgendaVaccins>[number];
type Resultat = {evenements:Evenement[];locales:number} | {erreur:true};
const formatJour=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
function liste(evenements:Evenement[]) {
 return <ul className="space-y-2">{evenements.map(e=><li key={e.cle} className="rounded-xl border bg-white p-3">
 <p className="text-sm font-semibold text-emerald-800">{formatJour.format(new Date(e.debut+"T12:00:00Z"))} · Toute la journée</p><p className="font-bold text-gray-900">{e.titre}</p><p className="whitespace-pre-line text-xs text-gray-600">{e.description}</p></li>)}</ul>;
}
export default function ApercuVaccinsAgenda({actions,aujourdHui}:{actions:ActionAgenda[];aujourdHui:string}) {
 const [resultat,setResultat]=useState<Resultat|null>(null);
 useEffect(()=>{
  function calculer(){
   try {
    const raw=window.localStorage.getItem(stockageEcheances);
    const parsed:unknown=raw===null?{}:JSON.parse(raw);
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||Object.values(parsed).some(v=>typeof v!=="string"))throw Error("Décisions locales invalides");
    const decisions=parsed as Record<string,string>;
    const decisionPour=(a:ActionAgenda):Decision=>{const val=decisions[cleEcheance(a)];return val===undefined?{statut:"ACTIVE"}:val==="ANNULEE"?{statut:"ANNULEE"}:{statut:"REPORTEE",jusquAu:val};};
    setResultat({evenements:projeterAgendaVaccins(actions,decisionPour),locales:Object.keys(decisions).length});
   }catch{setResultat({erreur:true});}
  }
  calculer();const update=(e:StorageEvent)=>{if(e.key===stockageEcheances||e.key===null)calculer();};
  window.addEventListener("storage",update);return ()=>window.removeEventListener("storage",update);
 },[actions]);
 if(!resultat)return <p>Lecture des choix de cet appareil…</p>;
 if("erreur" in resultat)return <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-900">Impossible de vérifier les décisions locales ou les dates. Aucun événement n’est proposé.</p>;
 const venir=resultat.evenements.filter(e=>e.debut>=aujourdHui), retard=resultat.evenements.filter(e=>e.debut<aujourdHui);
 return <section className="space-y-4">
 <p className="text-sm text-gray-600">{resultat.evenements.length} événements proposés · {resultat.locales} décisions mémorisées sur cet appareil (certaines peuvent être anciennes).</p><h2 className="font-semibold text-emerald-950">Aujourd’hui et à venir ({venir.length})</h2>
 {venir.length?liste(venir):<p>Aucune échéance candidate à venir.</p>}
 {retard.length>0&&<details className="rounded-xl border bg-gray-50 p-3"><summary className="cursor-pointer font-semibold">Échéances déjà passées ({retard.length})</summary><div className="mt-3">{liste(retard)}</div></details>}
 </section>;
}
