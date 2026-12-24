"use client";
import { useState } from "react";
import Link from "next/link";
type Apercu={ventes:number;fichesACreer:number;archivesACompleter:number;detailsALier:number;veaux:number;vaches:number;montantHT:number;anciennesVentesRapprochees:number;anciensLibellesCorriges:number;montantDejaComptabiliseHT:number;empreinte:string;ecarts:{national:string;travail:string;raison:string}[];dejaPresents:number};
type Resultat={ventes:number;fichesCreees:number;archivesCompletees:number;detailsRattaches:number;anciennesVentesRapprochees:number;dejaPresents:number};
const url="/api/sorties/import-historique";
export default function ImportVentesPage(){
  const [texte,setTexte]=useState("");
  const [lot,setLot]=useState<unknown>(null),[nom,setNom]=useState(""),[ht,setHt]=useState(false),[apercu,setApercu]=useState<Apercu|null>(null),[sauvegarde,setSauvegarde]=useState<string|null>(null),[resultat,setResultat]=useState<Resultat|null>(null),[erreur,setErreur]=useState(""),[enCours,setEnCours]=useState(false);
  async function lire(file:File|null){
    setLot(null);setNom("");setApercu(null);setSauvegarde(null);setResultat(null);setErreur("");
    if(!file)return;
    try{if(file.size>500000)throw new Error("Lot trop volumineux.");const data=JSON.parse(await file.text());if(!Array.isArray(data))throw new Error("Lot JSON attendu.");setLot(data);setNom(file.name);}catch(e){setErreur(e instanceof Error?e.message:"Fichier illisible.");}
  }
  async function sauvegarder(){
    setErreur("");setEnCours(true);setSauvegarde(null);
    try{
      const res=await fetch(url,{cache:"no-store"});if(!res.ok)throw new Error("Sauvegarde impossible.");
      const blob=await res.blob(),copie=JSON.parse(await blob.text());
      if(copie.format!=="cesam-ventes-sauvegarde-v1"||!/^[a-f0-9]{64}$/.test(copie.empreinte)||!copie.donnees?.animaux||!copie.donnees?.sorties||!Array.isArray(copie.donnees?.ventesHistoriques))throw new Error("Copie incomplète.");
      const lien=document.createElement("a");const objet=URL.createObjectURL(blob);lien.href=objet;lien.download="cesam-sauvegarde-ventes-"+copie.date.slice(0,10)+".json";lien.click();setTimeout(()=>URL.revokeObjectURL(objet),1000);
      setSauvegarde(copie.empreinte);
    }catch(e){setErreur(e instanceof Error?e.message:"Sauvegarde impossible.");}finally{setEnCours(false);}
  }
  async function envoyer(mode:"apercu"|"import"){
    setErreur("");setEnCours(true);
    if(mode==="apercu"){setApercu(null);setSauvegarde(null);setResultat(null);}
    try{
      const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode,lot,montantsHT:ht,empreinte:apercu?.empreinte,sauvegarde})});
      const data=await res.json();if(!res.ok)throw new Error(data.error??"Opération impossible.");
      if(mode==="apercu")setApercu(data);else{setResultat(data);setApercu(null);setSauvegarde(null);}
    }catch(e){setErreur(e instanceof Error?e.message:"Opération impossible.");}finally{setEnCours(false);}
  }
  const action="min-h-11 rounded-xl bg-emerald-800 px-4 font-semibold text-white disabled:opacity-40";
  return <main className="mx-auto max-w-3xl space-y-4 p-4 pb-24 text-slate-800">
    <Link href="/config/coulisses" className="text-sm font-semibold text-emerald-800 underline">Retour aux coulisses</Link>
    <h1 className="text-2xl font-bold text-emerald-950">Importer des ventes historiques</h1>
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-sm">Lot rapproché par numéro national exact. Les animaux actifs et les sorties existantes ne sont jamais écrasés.</p>
      <label className="block text-sm font-bold">Lot JSON validé<input aria-label="Lot JSON validé" className="mt-1 block w-full rounded border p-2" type="file" accept=".json,application/json" onChange={e=>void lire(e.target.files?.[0]??null)}/></label>
      <details className="rounded-xl border border-slate-200 p-2"><summary className="cursor-pointer text-xs font-semibold">Ou coller le lot JSON</summary>
        <textarea aria-label="Coller le lot JSON" value={texte} onChange={e=>setTexte(e.target.value)} className="mt-2 block w-full rounded border p-2 text-xs" rows={3}/>
        <button type="button" className={action} disabled={enCours||!texte} onClick={()=>{
          setLot(null);setNom("");setApercu(null);setSauvegarde(null);setResultat(null);setErreur("");
          try{if(texte.length>500000)throw new Error("Lot trop volumineux.");const data=JSON.parse(texte.replace(/^\uFEFF/,""));if(!Array.isArray(data))throw new Error("Lot JSON attendu.");setLot(data);setNom("Lot JSON collé ("+data.length+" lignes)");setTexte("");}catch(e){setErreur(e instanceof Error?e.message:"Lot illisible.");}
        }}>Lire le lot collé</button>
      </details>
      {nom&&<p className="text-xs text-slate-600">{nom}</p>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ht} onChange={e=>{setHt(e.target.checked);setApercu(null);setSauvegarde(null);}}/>Montants HT confirmés, poids de vente payables après réfaction</label>
      <button className={action} disabled={enCours||!lot||!ht} onClick={()=>void envoyer("apercu")}>Calculer l’aperçu</button>
    </section>
    {apercu&&<section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm" aria-label="Résultat de l’aperçu">
      <h2 className="text-lg font-bold">Aperçu sans écriture</h2>
      <p role="status" className="text-base font-bold">{apercu.ventes} ventes à ajouter · {apercu.dejaPresents} déjà présentes · {apercu.ecarts.length} écarts</p>
      <p>{apercu.fichesACreer} fiches à créer en archives · {apercu.archivesACompleter} archives à compléter · {apercu.detailsALier} détails de naissance à rattacher</p>
      <p>{apercu.veaux} veaux · {apercu.vaches} vaches · {apercu.montantHT.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})} HT</p>
      <p className="text-sm">{apercu.anciennesVentesRapprochees} ventes déjà présentes dans Finances ({apercu.montantDejaComptabiliseHT.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})} HT), rapprochées sans double compte.{apercu.anciensLibellesCorriges>0&&<> {apercu.anciensLibellesCorriges} anciens libellés de catégorie corrigés dans le calcul.</>}</p>
      {apercu.ecarts.length>0?<div className="space-y-2"><ul className="list-disc space-y-1 pl-5 text-sm text-rose-900">{apercu.ecarts.map(e=><li key={e.national}>{e.travail} · {e.national} : {e.raison}</li>)}</ul>
      <button type="button" className={action} disabled={enCours||!apercu.ventes} onClick={()=>{if(!Array.isArray(lot))return;const exclusions=new Set(apercu.ecarts.map(e=>e.national));const retenues=lot.filter(l=>!exclusions.has(l?.national));setLot(retenues);setNom("Lot sans écarts ("+retenues.length+" lignes)");setApercu(null);setSauvegarde(null);setResultat(null);}}>Écarter les lignes à vérifier</button></div>:<div className="flex flex-wrap gap-2">
        <button className={action} onClick={()=>void sauvegarder()} disabled={enCours||!apercu.ventes}>Télécharger la sauvegarde</button>
        <button className={action} onClick={()=>void envoyer("import")} disabled={enCours||!sauvegarde||!apercu.ventes}>Importer {apercu.ventes} ventes</button>
      </div>}
      {sauvegarde&&<p className="text-sm text-emerald-800" role="status">Copie préparée. Vérifie que le fichier est bien enregistré avant de poursuivre.</p>}
    </section>}
    {resultat&&<section className="rounded-2xl bg-emerald-50 p-4" role="status"><h2 className="font-bold">Import terminé</h2><p>{resultat.ventes} ventes ajoutées · {resultat.fichesCreees} fiches créées · {resultat.archivesCompletees} archives complétées · {resultat.detailsRattaches} détails rattachés.</p><p>{resultat.dejaPresents} déjà présentes, aucune écrasée. {resultat.anciennesVentesRapprochees} lignes historiques conservées sans double comptage.</p></section>}
    {enCours&&<p role="status">Opération en cours…</p>}{erreur&&<p className="rounded-xl bg-rose-50 p-3 text-rose-900" role="alert">{erreur}</p>}
  </main>;
}
