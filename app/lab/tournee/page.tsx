"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, ClipboardList, MapPin, Syringe, Tag, Wifi, Stethoscope, CalendarClock } from "lucide-react";

type Kind = "velage" | "vaccin" | "identification" | "soin" | "capteur";
type Action = { label: string; kind: Kind; urgent?: boolean };
type Visit = { id: string; name: string; place: string; actions: Action[] };

// Fictional examples only. No API calls, no health records or farm data writes.
const visits: Visit[] = [
  { id: "DEMO 101", name: "Églantine", place: "Bâtiment A · Case 1", actions: [{label:"Vêlage à surveiller",kind:"velage",urgent:true},{label:"Capteur à vérifier",kind:"capteur"}] },
  { id: "DEMO 102", name: "Jade", place: "Bâtiment A · Case 1", actions: [{label:"Suivi sanitaire prévu",kind:"soin"}] },
  { id: "DEMO 201", name: "Myrtille", place: "Bâtiment A · Case 2", actions: [{label:"Bouclage à réaliser",kind:"identification",urgent:true},{label:"Vaccin prévu",kind:"vaccin"}] },
  { id: "DEMO 202", name: "Noisette", place: "Bâtiment A · Case 2", actions: [{label:"Vaccin prévu",kind:"vaccin"}] },
  { id: "DEMO 301", name: "Olive", place: "Bâtiment B · Case 3", actions: [{label:"Soin prévu",kind:"soin"},{label:"Capteur à vérifier",kind:"capteur"}] },
  { id: "DEMO 401", name: "Pivoine", place: "Emplacement à vérifier", actions: [{label:"Bouclage à réaliser",kind:"identification"}] },
];
const icons = {velage:CalendarClock,vaccin:Syringe,identification:Tag,soin:Stethoscope,capteur:Wifi};
const order = (v: Visit) => v.actions.some(a=>a.urgent) ? 0 : 1;
const zones = [...new Set(visits.map(v=>v.place))];

export default function TourneeLab() {
  const [vu, setVu] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [mode, setMode] = useState<"reste"|"urgent"|"tous">("reste");
  const [zone, setZone] = useState<string | null>(null);
  const [preparation, setPreparation] = useState(false);
  const urgent = visits.filter(v=>order(v)===0);
  const remaining = visits.filter(v=>!vu.includes(v.id));
  const visible = useMemo(()=>visits.filter(v=>(mode==="tous"||!vu.includes(v.id))&&(mode!=="urgent"||order(v)===0)&&(!zone||v.place===zone)).sort((a,b)=>order(a)-order(b)),[vu,mode,zone]);
  const current = visits.find(v=>v.id===active);
  const passageRef = useRef<HTMLElement>(null);
  useEffect(()=>{ if(active && passageRef.current){ passageRef.current.scrollIntoView({block:"start",behavior:"auto"}); passageRef.current.focus({preventScroll:true}); } },[active]);
  const actionCount = visits.reduce((n,v)=>n+v.actions.length,0);
  function finish() {
    if (!current) return;
    const updated = vu.includes(current.id) ? vu : [...vu,current.id];
    setVu(updated);
    const next = visits.filter(v=>!updated.includes(v.id) && (mode!=="urgent"||order(v)===0)).sort((a,b)=>order(a)-order(b)||Number(b.place===current.place)-Number(a.place===current.place))[0];
    setActive(next?.id??null);
    if (next && zone && next.place!==zone) setZone(null);
  }
  function toggleZone(name: string) { setZone(z=>z===name?null:name); setActive(null); }
  return <div className="min-h-screen bg-[#f6f1e7] text-[#213f37]">
    <div className="mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-7 pb-16">
      <Link href="/lab" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#526c61]"><ArrowLeft size={17}/> Retour au Labo</Link>
      <header className="relative overflow-hidden rounded-[26px] bg-[#214940] px-5 py-5 text-[#f8f2df] sm:px-7">
        <svg aria-hidden="true" viewBox="0 0 160 110" className="absolute -right-3 -top-2 h-28 w-40 opacity-25 pointer-events-none" fill="none" stroke="#e9d8b3" strokeWidth="1.2"><path d="M5 103 60 59l48 35M32 79 76 41l69 62M87 49V25l18-14 18 14v40M91 27h29M99 48V35h11v13M3 109h155"/><path d="M137 19v13m-6-6h12M19 30v14m-7-7h14M5 91c26 1 43-8 54-22" strokeDasharray="3 4"/></svg>
        <p className="relative text-[10px] font-bold uppercase tracking-[.19em] text-[#d0e4bc]">Un Noël à la ferme · prototype</p>
        <h1 className="relative mt-2 text-4xl font-black tracking-tight sm:text-5xl">Ma tournée</h1>
        <p className="relative mt-1 text-[13px] text-[#e2ecda]">Tous les passages à prévoir, animal par animal.</p>
        <div className="relative mt-5 flex items-center justify-between gap-2">
          <div><span className="text-3xl font-black">{remaining.length}</span><span className="ml-1 text-xs font-medium">animaux à voir</span></div>
          <div className="rounded-full bg-[#ffffff1b] px-3 py-2 text-xs font-semibold">{actionCount} actions · {zones.length-1} cases</div>
        </div>
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Passages simulés vus" aria-valuenow={vu.length} aria-valuemin={0} aria-valuemax={visits.length}><div className="h-full rounded-full bg-[#c4d9a1] transition-[width] motion-reduce:transition-none" style={{width:vu.length/visits.length*100+"%"}}/></div>
        <div className="relative mt-2 flex items-center justify-between text-xs text-[#dce6d5]"><span>{vu.length}/{visits.length} passages vus</span><span>{remaining.filter(v=>order(v)===0).length} prioritaires</span></div>
      </header>
      <p className="mt-2 text-center text-[11px] text-[#5b7167]">Exemples fictifs. Aucun acte ne sera enregistré.</p>
      {!active&&visible.some(v=>!vu.includes(v.id))&&<button type="button" onClick={()=>setActive(visible.find(v=>!vu.includes(v.id))?.id??null)} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#dce8d4] font-bold text-[#264b40]">Démarrer la tournée <ArrowRight size={18}/></button>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {([["reste","À voir"],["urgent","Prioritaires"],["tous","Tous"]] as const).map(([m,label])=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>{setMode(m);setActive(null)}} className={"min-h-11 rounded-full border px-4 text-sm font-bold "+(mode===m?"border-[#254e43] bg-[#254e43] text-white":"border-[#dbddd0] bg-white/80 text-[#355b4f]")}>{label}{m==="urgent"?" · "+urgent.filter(v=>!vu.includes(v.id)).length:""}</button>)}
        <button type="button" aria-expanded={preparation} onClick={()=>setPreparation(p=>!p)} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#dbddd0] bg-white/80 px-3 text-xs font-bold"><ClipboardList size={17}/> Préparer <ChevronDown size={14}/></button>
      </div>
      {preparation&&<section className="mt-3 rounded-2xl border border-[#d8ddd0] bg-white p-3" aria-label="Préparer la tournée"><h2 className="font-bold">À préparer avant de partir</h2><p className="mt-1 text-xs text-[#5b7167]">À vérifier selon les actes prévus, sans suggestion de produit ni de dose.</p><div className="mt-3 grid grid-cols-2 gap-2">{(["vaccin","identification","capteur","soin"] as const).map(k=>{const Icon=icons[k];return <div className="flex items-center gap-2 rounded-xl bg-[#eff1e8] p-2 text-xs font-semibold" key={k}><Icon size={17}/>{remaining.flatMap(v=>v.actions).filter(a=>a.kind===k).length} {({vaccin:"vaccins",identification:"bouclages",capteur:"capteurs",soin:"soins"} as const)[k]}</div>})}</div></section>}
      <section className="mt-5" aria-label="Cases de la tournée">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-black text-lg">Tes étapes</h2>{zone&&<button type="button" onClick={()=>{setZone(null);setActive(null)}} className="min-h-11 text-xs font-bold underline">Toutes les cases</button>}</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{zones.map((name,i)=>{const count=remaining.filter(v=>v.place===name).length;return <button type="button" key={name} onClick={()=>toggleZone(name)} aria-pressed={zone===name} className={"relative min-h-24 rounded-2xl border p-3 text-left "+(zone===name?"border-[#35594c] bg-[#dce8d4]":"border-[#dddcd1] bg-[#fffdf8]")}><div className="flex items-center justify-between text-xs text-[#567167]"><span>0{i+1}</span><MapPin size={14}/></div><b className="mt-2 block text-sm leading-tight">{name}</b><span className="mt-1 block text-xs text-[#567167]">{count} à voir {count===0?"✓":""}</span></button>})}</div>
      </section>
      {current&&<section ref={passageRef} tabIndex={-1} aria-label="Passage animal en cours" className="scroll-mt-20 mt-5 rounded-3xl border-2 border-[#497767] bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between"><span className="text-xs font-bold uppercase tracking-wider text-[#5a786b]">En cours · {current.place}</span><button type="button" onClick={()=>setActive(null)} className="min-h-11 px-2 text-xs underline">Fermer</button></div>
        <h2 className="text-3xl font-black tracking-tight">{current.name}</h2><p className="text-sm text-[#5b7167]">{current.id}</p>
        <div className="mt-3 space-y-2">{current.actions.map(a=>{const Icon=icons[a.kind];return <div key={a.label} className="flex items-center gap-3 rounded-xl bg-[#f2f3ec] p-3"><Icon size={18}/><span className="flex-1 text-sm font-bold">{a.label}</span>{a.urgent&&<span className="rounded-full bg-[#f4d8c1] px-2 py-1 text-[10px] font-bold text-[#794020]">Priorité</span>}</div>})}</div>
        <button type="button" onClick={finish} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#274f43] text-sm font-bold text-white"><Check size={19}/> Passage vu · suivant <ArrowRight size={17}/></button>
        <span className="mt-2 block text-center text-[11px] text-[#5b7167]">Simulation uniquement. « Vu » ne signifie pas soin réalisé.</span>
      </section>}
      <section className="mt-5" aria-label="Animaux à voir">
        <h2 className="mb-2 text-lg font-black">{zone??"Tes animaux"}</h2>
        {!visible.length&&<div className="flex items-center gap-2 rounded-2xl border bg-white p-4 font-semibold"><Check/> Aucun passage restant dans cette vue.</div>}
        <div className="space-y-2">{visible.map(v=><button type="button" key={v.id} aria-pressed={active===v.id} onClick={()=>setActive(v.id)} className={"w-full rounded-2xl border bg-white p-3 text-left "+(active===v.id?"border-[#4b7666] ring-2 ring-[#c6dacb]":"border-[#e1ded3]")}>
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><span className="text-xs font-semibold text-[#60766c]">{v.id} · {v.place}</span><h3 className="mt-0.5 text-xl font-black tracking-tight">{v.name}</h3></div>{vu.includes(v.id)?<Check size={21}/>:<ChevronRight size={21}/>}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">{v.actions.map(a=>{const Icon=icons[a.kind];return <span key={a.label} className={"inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold "+(a.urgent?"bg-[#f5dfc9] text-[#7b4728]":"bg-[#eaf0e7] text-[#385d4e]")}><Icon size={13}/>{a.label}</span>})}</div>
        </button>)}</div>
      </section>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5b7167]"><span>Une seule visite par animal, toutes ses tâches sous la main.</span><button type="button" className="min-h-11 font-bold underline" onClick={()=>{setVu([]);setActive(null);setMode("reste");setZone(null)}}>Recommencer la démo</button></div>
    </div>
  </div>;
}
