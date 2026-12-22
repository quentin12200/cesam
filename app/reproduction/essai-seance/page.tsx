"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ClipboardList, Search } from "lucide-react";

const COWS = [
  { id: "1001", nom: "Nacre", saillie: 57, pere: "Orion", dernierVelage: 132, type: "IA" },
  { id: "1002", nom: "Opale", saillie: 43, pere: "Atlas", dernierVelage: 112, type: "Saillie" },
  { id: "1003", nom: "Rosalie", saillie: null, pere: "", dernierVelage: 99, type: "" },
  { id: "1004", nom: "Savana", saillie: 78, pere: "Orion", dernierVelage: 141, type: "IA" },
  { id: "1005", nom: "Tulipe", saillie: 52, pere: "Atlas", dernierVelage: null, type: "Saillie" },
];
const QUICK_ACTIONS = ["Métrabole", "Estrumate", "Bolus", "À revérifier"];
type Result = "" | "PLEINE" | "VIDE";
type Draft = { resultat: Result; jours: string; pere: string; cycle: string; observations: string[]; actions: Record<string,string>; note: string };
const empty = (): Draft => ({resultat:"",jours:"",pere:"",cycle:"",observations:[],actions:{},note:""});
const dateKey = (d: Date) => new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
function shift(date: string, days: number) {
  const d = new Date(date+"T12:00:00"); d.setDate(d.getDate()+days); return dateKey(d);
}
const fmt = (date: string) => new Date(date+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"});
const shortFmt = (date: string) => new Date(date+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short"});
const pill = "min-h-11 rounded-xl border px-3 text-sm font-semibold transition active:scale-[0.98]";

export default function SimulationEcho() {
  const today = dateKey(new Date());
  const [date,setDate] = useState(today);
  const [query,setQuery] = useState("");
  const [active,setActive] = useState(COWS[0].id);
  const [drafts,setDrafts] = useState<Record<string,Draft>>({});
  const [saved,setSaved] = useState<Record<string,Draft>>({});
  const [summary,setSummary] = useState(false);
  const [extra,setExtra] = useState(false);
  const [otherObservation,setOtherObservation] = useState("");
  const [otherAction,setOtherAction] = useState("");
  const [notice,setNotice] = useState("");
  const cow = COWS.find(c=>c.id===active) ?? COWS[0];
  const draft = drafts[cow.id] ?? saved[cow.id] ?? empty();
  const pending = COWS.filter(c=>!saved[c.id]);
  const count = Object.keys(saved).length;
  const full = Object.values(saved).filter(d=>d.resultat==="PLEINE").length;
  const actionsTotal = Object.values(saved).reduce((n,d)=>n+Object.keys(d.actions).length,0);
  const match = COWS.filter(c=>(c.id+" "+c.nom).toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr")));
  const valid = !!draft.resultat && (draft.resultat!=="PLEINE" || (Number.isInteger(Number(draft.jours)) && Number(draft.jours)>0 && Number(draft.jours)<285)) && Object.values(draft.actions).every(d=>d>=date);
  const patch = (p: Partial<Draft>) => setDrafts(old=>({...old,[cow.id]:{...(old[cow.id]??saved[cow.id]??empty()),...p}}));
  function select(id: string) {
    setActive(id); setQuery(""); setExtra(false); setOtherAction(""); setOtherObservation(""); setSummary(false); setNotice("");
  }
  function search(value: string) {
    setQuery(value);
    const exact=COWS.find(c=>c.id===value.trim());
    if(exact)select(exact.id);
  }
  function choose(resultat: Result) {
    patch({resultat,cycle:resultat==="PLEINE"?"":draft.cycle,jours:resultat==="PLEINE"?(draft.jours||String(cow.saillie??"")):"",pere:resultat==="PLEINE"?(draft.pere||cow.pere):""});
  }
  function toggleObs(name: string) {
    patch({observations:draft.observations.includes(name)?draft.observations.filter(n=>n!==name):[...draft.observations,name]});
  }
  function toggleAction(name:string) {
    const next={...draft.actions}; if(name in next)delete next[name];else next[name]=date; patch({actions:next});
  }
  function validate() {
    if(!valid)return;
    const updated={...saved,[cow.id]:{...draft,actions:{...draft.actions},observations:[...draft.observations]}};
    setSaved(updated);
    setDrafts(old=>{const next={...old};delete next[cow.id];return next});
    const rest=COWS.filter(c=>!updated[c.id]);
    setQuery("");setExtra(false);setOtherAction("");setOtherObservation("");
    setNotice(cow.id+" · "+cow.nom+" validée");
    if(rest.length){setActive(rest[0].id);}else{setSummary(true);}
  }

  return <div className="fixed inset-0 z-[60] flex flex-col bg-[#f7f7f1] text-emerald-950 sm:items-center">
    <div className="flex h-full w-full max-w-2xl flex-col min-h-0 bg-[#f7f7f1] sm:border-x sm:border-emerald-100">
      <header className="shrink-0 rounded-b-2xl bg-[#00594e] px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <Link href="/reproduction" aria-label="Quitter la simulation" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10"><ArrowLeft size={20}/></Link>
          <div className="min-w-0 flex-1"><div className="text-[10px] font-bold uppercase tracking-widest text-lime-200">Labo · Démonstration</div><h1 className="text-xl font-black tracking-tight">Séance d’échographies</h1></div>
          <button type="button" onClick={()=>setSummary(true)} className="rounded-xl bg-white/10 px-3 py-3 text-sm font-bold">Terminer</button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <label className="text-xs font-semibold">Date de séance<input aria-label="Date de séance" type="date" value={date} max={today} disabled={count>0} onChange={e=>e.target.value&&setDate(e.target.value)} className="ml-1 rounded-lg bg-white/10 px-2 py-2 text-sm text-white disabled:opacity-70"/></label>
          <span className="shrink-0 text-sm font-bold"><span className="text-2xl text-lime-200">{count}</span> / {COWS.length}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={count} aria-valuemax={COWS.length} aria-valuemin={0}><div className="h-full rounded-full bg-lime-300 transition-all" style={{width:count/COWS.length*100+"%"}}/></div>
        <div className="mt-2 flex justify-between text-xs text-emerald-100"><span>{count} enregistrée{count===1?"":"s"}</span><span>{pending.length} restante{pending.length===1?"":"s"}</span></div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-3 sm:px-5">
        <p className="mb-3 text-center text-[11px] text-gray-500">Vaches fictives · aucune écriture dans Césame</p>
        {notice&&<p role="status" className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-100 p-3 text-sm font-bold text-emerald-900"><Check size={18}/>{notice}</p>}
        {summary?<div className="space-y-3">
          <section className="rounded-2xl bg-white p-4 shadow-sm border border-emerald-100">
            <h2 className="flex items-center gap-2 text-lg font-black"><ClipboardList size={20}/> Compte rendu · {shortFmt(date)}</h2>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-green-50 p-3"><strong className="block text-2xl">{full}</strong><span className="text-xs">Pleines</span></div><div className="rounded-xl bg-red-50 p-3"><strong className="block text-2xl">{count-full}</strong><span className="text-xs">Vides</span></div><div className="rounded-xl bg-amber-50 p-3"><strong className="block text-2xl">{actionsTotal}</strong><span className="text-xs">Actions</span></div></div>
            <p className="mt-3 text-sm text-gray-600">{pending.length} restante{pending.length===1?"":"s"} à échographier.</p>
          </section>
          {COWS.filter(c=>saved[c.id]).map(c=>{const d=saved[c.id];return <button key={c.id} onClick={()=>select(c.id)} className="flex w-full items-start justify-between gap-2 rounded-xl border bg-white p-3 text-left"><span className="min-w-0"><strong>{c.id} · {c.nom}</strong><span className="block text-xs text-gray-600">{[d.cycle,...d.observations,...Object.entries(d.actions).map(([a,when])=>a+" · "+shortFmt(when)),d.note].filter(Boolean).join(" · ")||"Aucune observation"}</span></span><span className={"rounded-lg px-2 py-1 text-xs font-bold "+(d.resultat==="PLEINE"?"bg-green-100 text-green-800":"bg-red-100 text-red-800")}>{d.resultat==="PLEINE"?"Pleine":"Vide"}</span></button>})}
          {pending.length>0&&<button onClick={()=>select(pending[0].id)} className="min-h-12 w-full rounded-xl bg-emerald-800 px-4 font-bold text-white">Reprendre les {pending.length} restantes</button>}
          <button onClick={()=>{setSaved({});setDrafts({});setSummary(false);setNotice("");select(COWS[0].id)}} className="min-h-11 w-full rounded-xl border border-emerald-200 text-sm font-bold">Recommencer la démonstration</button>
        </div>:<>
          <div className="sticky top-0 z-10 rounded-xl bg-[#f7f7f1] pb-2">
            <label className="flex min-h-12 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 shadow-sm"><Search size={20} className="text-emerald-700"/><input inputMode="search" className="min-w-0 flex-1 text-base outline-none" placeholder="Numéro ou nom de la vache" value={query} onChange={e=>search(e.target.value)}/></label>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {(query?match:pending.concat(COWS.filter(c=>saved[c.id]))).map(c=><button type="button" key={c.id} onClick={()=>select(c.id)} aria-pressed={c.id===cow.id} className={"flex shrink-0 items-center gap-1 rounded-full border px-3 py-2 text-sm font-bold "+(c.id===cow.id?"bg-emerald-800 border-emerald-800 text-white":saved[c.id]?"border-emerald-200 bg-emerald-50 text-emerald-700":"border-gray-200 bg-white text-gray-700")}>{saved[c.id]&&<Check size={14}/>} {c.id}</button>)}
              {query&&match.length===0&&<span className="py-2 text-sm text-gray-500">Aucune correspondance</span>}
            </div>
          </div>
          <article className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">
            <div className="border-b border-emerald-100 bg-emerald-50 p-3.5">
              <div className="flex items-center gap-2"><strong className="rounded-xl bg-[#e6f480] px-3 py-1.5 font-mono text-2xl tracking-tight">{cow.id}</strong><div><h2 className="text-lg font-black">{cow.nom}</h2><p className="text-xs text-gray-600">{saved[cow.id]?"Déjà validée · modification possible":"À échographier"}</p></div></div>
              <p className="mt-2 text-xs text-gray-600">{cow.saillie!==null?cow.type+" "+shortFmt(shift(date,-cow.saillie))+" · il y a "+cow.saillie+" j · "+cow.pere:"Saillie —"}</p>
              <p className="mt-0.5 text-xs text-gray-600">{cow.dernierVelage!==null?"Dernier vêlage "+shortFmt(shift(date,-cow.dernierVelage))+" · il y a "+cow.dernierVelage+" j":"Génisse"}</p>
            </div>
            <div className="space-y-4 p-3.5">
              <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Résultat</h3><div className="grid grid-cols-2 gap-3">
                <button aria-pressed={draft.resultat==="PLEINE"} onClick={()=>choose("PLEINE")} className={"min-h-14 rounded-xl border-2 text-lg font-black "+(draft.resultat==="PLEINE"?"border-emerald-700 bg-emerald-700 text-white":"border-emerald-200 bg-emerald-50 text-emerald-800")}>Pleine</button>
                <button aria-pressed={draft.resultat==="VIDE"} onClick={()=>choose("VIDE")} className={"min-h-14 rounded-xl border-2 text-lg font-black "+(draft.resultat==="VIDE"?"border-red-600 bg-red-600 text-white":"border-red-200 bg-red-50 text-red-700")}>Vide</button>
              </div></section>
              {draft.resultat==="PLEINE"&&<section className="rounded-xl bg-green-50 p-3"><div className="flex items-center justify-between gap-2"><label className="text-sm font-bold" htmlFor="jours">Stade de gestation (j)</label><input id="jours" type="number" inputMode="numeric" min={1} max={284} value={draft.jours} onChange={e=>patch({jours:e.target.value})} className="min-h-11 w-24 rounded-lg border border-green-300 bg-white px-2 text-center text-lg font-black"/></div>
                {cow.saillie!==null&&<p className="mt-1 text-xs text-green-700">Estimation selon la saillie · à confirmer</p>}
                <label className="mt-2 flex items-center justify-between gap-2 text-sm font-bold">Père<input value={draft.pere} onChange={e=>patch({pere:e.target.value})} placeholder="—" className="min-h-11 w-1/2 rounded-lg border border-green-200 bg-white px-2 text-sm"/></label>
                {Number(draft.jours)>0&&Number(draft.jours)<285&&<p className="mt-2 text-sm">Terme estimé : <strong>{fmt(shift(date,285-Number(draft.jours)))}</strong></p>}
              </section>}
              {draft.resultat==="VIDE"&&<section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Cycle observé</h3><div className="grid grid-cols-2 gap-2">{["Cyclée","Non cyclée"].map(c=><button key={c} aria-pressed={draft.cycle===c} onClick={()=>patch({cycle:draft.cycle===c?"":c})} className={pill+" "+(draft.cycle===c?"border-teal-500 bg-teal-100 text-teal-900":"border-gray-200")}>{c}</button>)}</div></section>}
              <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Observations</h3><div className="flex flex-wrap gap-2">{["Métrite",...draft.observations.filter(s=>s!=="Métrite")].map(s=><button key={s} onClick={()=>toggleObs(s)} aria-pressed={draft.observations.includes(s)} className={pill+" "+(draft.observations.includes(s)?"border-sky-400 bg-sky-100 text-sky-900":"border-gray-200")}>{s}</button>)}<button onClick={()=>setExtra(!extra)} className={pill+" border-dashed border-gray-300 text-gray-600"}>+ Autre / Note <ChevronDown size={14} className="inline"/></button></div>
                {extra&&<div className="mt-2 space-y-2"><div className="flex gap-2"><input value={otherObservation} onChange={e=>setOtherObservation(e.target.value)} placeholder="Autre observation" className="min-h-11 min-w-0 flex-1 rounded-xl border px-3 text-sm"/><button disabled={!otherObservation.trim()} onClick={()=>{toggleObs(otherObservation.trim());setOtherObservation("")}} className="rounded-xl bg-sky-100 px-3 font-bold">Ajouter</button></div><textarea value={draft.note} onChange={e=>patch({note:e.target.value})} placeholder="Note facultative" className="min-h-16 w-full rounded-xl border p-3 text-sm"/></div>}
              </section>
              <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-800">À prévoir</h3><div className="flex flex-wrap gap-2">{[...new Set([...QUICK_ACTIONS,...Object.keys(draft.actions)])].map(a=><button key={a} onClick={()=>toggleAction(a)} aria-pressed={a in draft.actions} className={pill+" "+(a in draft.actions?"border-amber-400 bg-amber-100 text-amber-950":"border-gray-200")}>{a in draft.actions?"✓ ":""}{a}</button>)}<button onClick={()=>setOtherAction(otherAction?"":" ")} className={pill+" border-dashed border-amber-300 text-amber-800"}>+ Autre</button></div>
                {otherAction!==""&&<div className="mt-2 flex gap-2"><input value={otherAction.trimStart()} onChange={e=>setOtherAction(e.target.value||" ")} placeholder="Nom de l’action" className="min-h-11 min-w-0 flex-1 rounded-xl border px-3 text-sm"/><button disabled={!otherAction.trim()} onClick={()=>{toggleAction(otherAction.trim());setOtherAction("")}} className="rounded-xl bg-amber-100 px-3 font-bold">Ajouter</button></div>}
                {Object.entries(draft.actions).map(([name,due])=><label key={name} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold">{name}<input aria-label={"Échéance "+name} type="date" min={date} value={due} onChange={e=>patch({actions:{...draft.actions,[name]:e.target.value}})} className="min-h-11 min-w-0 rounded-lg border border-amber-200 bg-white px-2"/></label>)}
              </section>
            </div>
          </article>
          {count>0&&<button onClick={()=>setSummary(true)} className="mt-3 flex min-h-11 w-full items-center justify-between rounded-xl border border-emerald-100 bg-white px-3 text-sm font-bold"><span>✓ {count} vache{count>1?"s":""} enregistrée{count>1?"s":""}</span><span>Voir le récapitulatif <ArrowRight size={14} className="inline"/></span></button>}
        </>}
      </main>
      {!summary&&<footer className="shrink-0 border-t border-emerald-100 bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
        <button disabled={!valid} onClick={validate} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-base font-black text-white shadow-sm disabled:bg-gray-200 disabled:text-gray-500"><Check size={20}/>{saved[cow.id]?"Valider les modifications":"Valider "+cow.id}</button>
        <button onClick={()=>{const next=pending.find(c=>c.id!==cow.id); if(next)select(next.id);else setSummary(true)}} className="mt-1 min-h-10 w-full text-sm font-semibold text-gray-600">Passer à une autre vache <ArrowRight size={15} className="inline"/></button>
      </footer>}
    </div>
  </div>;
}
