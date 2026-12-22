"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Baby, Check, ChevronRight, ClipboardList, RefreshCw, Stethoscope, Syringe, Tag, X } from "lucide-react";

type Tache = { id: string; groupe: "velages" | "vaccins" | "soins"; titre: string; texte: string; nombre?: number };
const taches: Tache[] = [
  { id: "v1", groupe: "velages", titre: "7012 · Alizée", texte: "Terme dépassé de 2 jours. À surveiller." },
  { id: "v2", groupe: "velages", titre: "7038 · Brume", texte: "Terme prévu aujourd’hui." },
  { id: "va1", groupe: "vaccins", titre: "Cryptium", texte: "Rappels à faire aujourd’hui.", nombre: 6 },
  { id: "s1", groupe: "soins", titre: "7024 · Ambre", texte: "Une action de suivi a été prévue aujourd’hui." },
];
const etapes = [
  { id: "velages", titre: "Vêlages", action: "Voir les vaches", texte: "À surveiller", icon: Baby, style: "border-[#efb8b8] bg-[#ffebe9] text-[#9f2031]", solide: "bg-[#ac283b] text-white" },
  { id: "vaccins", titre: "Vaccins", action: "Voir les rappels", texte: "À vacciner", icon: Syringe, style: "border-[#efb8b8] bg-[#ffebe9] text-[#9f2031]", solide: "bg-[#ac283b] text-white" },
  { id: "soins", titre: "Soins", action: "Voir les soins", texte: "À faire", icon: Stethoscope, style: "border-[#efca71] bg-[#fff0c6] text-[#794700]", solide: "bg-[#ffbb35] text-[#472c00]" },
] as const;

function Paysage() {
  return <svg viewBox="0 0 360 128" aria-hidden="true" className="h-full w-full" fill="none">
    <rect width="360" height="128" rx="20" fill="#dfeada"/>
    <circle cx="286" cy="31" r="20" fill="#f3c962"/>
    <path d="M0 80C48 40 95 43 146 80C205 35 257 48 360 74V128H0Z" fill="#bad3ac"/>
    <path d="M0 100C66 65 124 72 176 104C237 76 290 68 360 100V128H0Z" fill="#82b28b"/>
    <path d="M147 128c14-25 34-32 58-43l17 3c-24 13-38 25-43 40" fill="#dfceaa"/>
    <path d="M206 50h58v46h-58z" fill="#f6eee0"/><path d="m199 54 36-26 36 26z" fill="#a86448"/><path d="M229 69h14v27h-14z" fill="#8f694c"/><path d="M213 63h10v10h-10zm35 0h10v10h-10z" fill="#86b2af"/>
    <path d="M100 48v41m8-30-8-12-8 12m14 7-6-10-6 10" stroke="#47795b" strokeWidth="4" strokeLinecap="round"/>
    <g transform="translate(48 81)"><rect x="0" y="0" width="36" height="19" rx="8" fill="#fff6e8"/><path d="M8 3c7 0 9 5 5 9S4 8 8 3zm16 4c5-3 10 0 8 6s-8 6-8-6" fill="#78624e"/><rect x="29" y="-3" width="16" height="15" rx="6" fill="#fff6e8"/><path d="M3 16v9m27-9v9m10-26 4-4M31-1l-4-4" stroke="#78624e" strokeWidth="3" strokeLinecap="round"/><circle cx="39" cy="3" r="1.5" fill="#3c4239"/></g>
    <g stroke="#e9f4e3" strokeWidth="2" strokeLinecap="round"><path d="M14 109h38m-31-7v15m23-15v15M295 105h42m-35-7v14m26-14v14"/></g>
  </svg>;
}

export default function AccueilV3(){
  const [faits,setFaits]=useState<string[]>([]);
  const [ouvert,setOuvert]=useState<string|null>(null);
  const [pesees,setPesees]=useState(15);
  const [echos,setEchos]=useState(5);
  const [vue,setVue]=useState<"jour"|"semaine">("jour");
  const [fond,setFond]=useState(false);
  const restantes=taches.filter(t=>!faits.includes(t.id));
  const resteGroupe=(id:string)=>restantes.filter(t=>t.groupe===id);
  const etapesFaites=etapes.filter(e=>resteGroupe(e.id).length===0).length;
  const prochaine=etapes.find(e=>resteGroupe(e.id).length>0);
  const etapeOuverte=etapes.find(e=>e.id===ouvert);
  const encours=ouvert?resteGroupe(ouvert)[0]:undefined;
  const traiter=(id:string)=>setFaits(prev=>prev.includes(id)?prev:[...prev,id]);

  return <main className="mx-auto max-w-[68rem] px-4 pb-20 pt-4 text-[#193e33] sm:px-7">
    <nav className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm"><div className="flex items-center gap-3"><Link href="/" className="font-semibold underline underline-offset-2">V1</Link><Link href="/accueil-v2" className="font-semibold underline underline-offset-2">V2</Link></div><b className="rounded-full bg-[#eedfbc] px-3 py-1 text-xs uppercase tracking-wide text-[#684a18]">V3 · Démo</b></nav>
    <header className="relative overflow-hidden rounded-[1.7rem] border border-[#d1e0cf] bg-[#e7f0e2] p-4 sm:grid sm:grid-cols-[1fr_.85fr] sm:items-center sm:gap-4 sm:p-6">
      <div>
        <p className="text-sm font-bold text-[#54795c]">Bonjour Céline ! ☀️</p>
        <h1 className="mt-1 text-[2rem] font-black leading-[1.02] tracking-tight sm:text-[2.75rem]">Mon tour de ferme</h1>
        <p className="mt-2 text-base font-semibold">{prochaine?`Encore ${3-etapesFaites} étapes importantes.`:"Bravo, ton tour du jour est terminé !"}</p>
        <div className="mt-3 flex max-w-[18rem] gap-1.5" aria-label={`${etapesFaites} étapes sur 3 terminées`}>
          {etapes.map(e=><span key={e.id} className={`grid h-8 flex-1 place-items-center rounded-full ${resteGroupe(e.id).length===0?"bg-[#3f8655] text-white":"bg-white text-[#54795c]"}`}>{resteGroupe(e.id).length===0?<Check size={18}/>:<e.icon size={18}/>}</span>)}
        </div>
      </div>
      <div className="mt-4 h-24 sm:mt-0 sm:h-36"><Paysage/></div>
    </header>

    <div className="mt-5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-black tracking-tight">Ce qui compte</h2><div className="flex rounded-full bg-white p-1 text-sm font-bold ring-1 ring-[#d8e3d5]"><button type="button" onClick={()=>setVue("jour")} aria-pressed={vue==="jour"} className={`min-h-10 rounded-full px-3 ${vue==="jour"?"bg-[#275a43] text-white":"text-[#577160]"}`}>Aujourd’hui</button><button type="button" onClick={()=>setVue("semaine")} aria-pressed={vue==="semaine"} className={`min-h-10 rounded-full px-3 ${vue==="semaine"?"bg-[#275a43] text-white":"text-[#577160]"}`}>7 jours</button></div></div>
    {prochaine&&vue==="jour"&&<button type="button" onClick={()=>setOuvert(prochaine.id)} className="mt-3 flex w-full items-center gap-3 rounded-[1.4rem] bg-[#275a43] px-4 py-4 text-left text-white shadow-sm transition hover:bg-[#337253]"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15"><prochaine.icon size={27}/></span><span className="min-w-0 flex-1"><span className="block text-xs font-medium text-[#d9ead9]">PROCHAINE ÉTAPE</span><strong className="block text-xl">{prochaine.titre}</strong></span><span className="flex shrink-0 items-center gap-1 text-sm font-bold">Y aller <ChevronRight size={19}/></span></button>}
    {vue==="jour"?<div className="mt-3 grid gap-2.5 sm:grid-cols-3">
      {etapes.map(e=>{ const reste=resteGroupe(e.id); const nb=reste.reduce((n,t)=>n+(t.nombre??1),0); const fini=!reste.length; return <button type="button" key={e.id} onClick={()=>setOuvert(e.id)} className={`group flex min-h-24 w-full items-center gap-3 rounded-[1.35rem] border px-3.5 py-3.5 text-left shadow-sm transition hover:brightness-95 sm:min-h-40 sm:flex-col sm:items-start ${fini?"border-[#cfe0d1] bg-[#edf6eb] text-[#346a45]":e.style}`}>
        <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${fini?"bg-[#d1e7d0]":e.solide}`}>{fini?<Check size={26}/>:<e.icon size={27}/>}</span><span className="min-w-0 flex-1"><span className="block text-lg font-black">{e.titre}</span><span className="block text-sm font-semibold">{fini?"Terminé":e.texte}</span></span><span className="flex shrink-0 items-center gap-1 sm:w-full sm:justify-between"><b className="text-4xl font-black leading-none tabular-nums">{nb}</b><ChevronRight size={20}/></span>
      </button>})}
    </div>:<div className="mt-3 grid gap-3 sm:grid-cols-3">
      <button type="button" onClick={()=>setOuvert("veille-velage")} className="flex items-center gap-3 rounded-2xl border border-[#edce8f] bg-[#fff2d6] p-4 text-left text-[#79500d]"><Baby size={29}/><span className="flex-1"><b className="block text-lg">1 vêlage</b><span>Dans 2 jours</span></span><ChevronRight size={20}/></button>
      <button type="button" onClick={()=>setOuvert("veille-vaccins")} className="flex items-center gap-3 rounded-2xl border border-[#edce8f] bg-[#fff2d6] p-4 text-left text-[#79500d]"><Syringe size={29}/><span className="flex-1"><b className="block text-lg">2 vaccins</b><span>Dates à surveiller</span></span><ChevronRight size={20}/></button>
      <button type="button" onClick={()=>setOuvert("veille-soins")} className="flex items-center gap-3 rounded-2xl border border-[#d4e4d3] bg-[#edf4eb] p-4 text-left"><Stethoscope size={29}/><span className="flex-1"><b className="block text-lg">1 contrôle</b><span>Dans 4 jours</span></span><ChevronRight size={20}/></button>
    </div>}

    <h2 className="mb-2 mt-6 text-xl font-black tracking-tight">Tes ateliers</h2>
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={()=>setOuvert("pesee")} className="flex min-h-40 flex-col rounded-[1.4rem] border border-[#d4e2d3] bg-[#e7f0e2] p-4 text-left shadow-sm transition hover:bg-[#dcebd8]"><div className="grid size-12 place-items-center rounded-[1rem] bg-white font-black text-xl">KG</div><b className="mt-2 text-xl">Pesée</b><p className="mt-1 text-base font-bold tabular-nums">{pesees} / 24</p><div className="mt-2 h-2 rounded-full bg-white"><div className="h-full rounded-full bg-[#3f8655] transition-all" style={{width:`${pesees/24*100}%`}}/></div><span className="mt-3 inline-flex items-center gap-1 text-sm font-black text-[#275a43]">Reprendre <ChevronRight size={17}/></span></button>
      <button type="button" onClick={()=>setOuvert("echos")} className="flex min-h-40 flex-col rounded-[1.4rem] border border-[#cfdfe7] bg-[#e3f0f4] p-4 text-left shadow-sm transition hover:bg-[#d7eaf0]"><div className="grid size-12 place-items-center rounded-[1rem] bg-white text-[#336d7a]"><RefreshCw size={28}/></div><b className="mt-2 break-words text-xl">Échographies</b><p className="mt-1 text-base font-bold tabular-nums">{echos} à faire</p><span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-black text-[#336d7a]">Commencer <ChevronRight size={17}/></span></button>
    </div>

    <div className="mt-5 rounded-[1.4rem] border border-[#d6e2d3] bg-white p-4">
      <button type="button" onClick={()=>setFond(!fond)} aria-expanded={fond} className="flex min-h-10 w-full items-center justify-between gap-2 text-left"><h2 className="text-lg font-black">Le reste du troupeau</h2><ChevronRight size={21} className={fond?"rotate-90":""}/></button>
      {fond&&<div className="mt-2 space-y-1">
        <button type="button" onClick={()=>setOuvert("identification")} className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-[#f3f6f0] p-3 text-left"><Tag size={23}/><b className="flex-1 text-base">Identification</b><b>3</b><ChevronRight size={18}/></button>
        <button type="button" onClick={()=>setOuvert("veille-vaccins")} className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-[#f3f6f0] p-3 text-left"><Syringe size={23}/><b className="flex-1 text-base">Autres vaccins</b><ChevronRight size={18}/></button>
        <button type="button" onClick={()=>setOuvert("notes")} className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-[#f3f6f0] p-3 text-left"><ClipboardList size={23}/><b className="flex-1 text-base">Notes et autres suivis</b><ChevronRight size={18}/></button>
      </div>}
    </div>
    <footer className="mt-5 flex flex-wrap justify-between gap-2 text-sm text-[#607568]"><span>Démo fictive. Rien n’est enregistré.</span><button type="button" onClick={()=>{setFaits([]);setPesees(15);setEchos(5);setVue("jour");setFond(false);setOuvert(null)}} className="font-bold underline">Rejouer le tour</button></footer>

    {ouvert&&<div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#102820]/45 p-2 sm:items-center" onClick={()=>setOuvert(null)}>
      <section role="dialog" aria-modal="true" aria-label="Simulation d’une action" className="max-h-[85dvh] w-full max-w-lg overflow-auto rounded-[1.6rem] bg-white p-5 text-lg shadow-2xl" onClick={e=>e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold text-[#847554]">DÉMONSTRATION</p><h2 className="mt-1 text-2xl font-black">{etapeOuverte?.titre??(ouvert==="pesee"?"Séance de pesée":ouvert==="echos"?"Échographies":ouvert==="veille-vaccins"?"Vaccins à venir":ouvert==="veille-velage"?"Prochain vêlage":ouvert==="veille-soins"?"Contrôle à venir":ouvert==="identification"?"Identification":"Notes et suivis")}</h2></div><button type="button" onClick={()=>setOuvert(null)} aria-label="Fermer" className="grid size-12 shrink-0 place-items-center rounded-full bg-[#edf3eb]"><X size={25}/></button></div>
        {etapeOuverte&&(encours?<div className="my-4 rounded-2xl border border-[#dce5d8] bg-[#f3f7ef] p-4"><span className="block text-sm font-bold text-[#607568]">{resteGroupe(ouvert).length} action{resteGroupe(ouvert).length===1?"":"s"} restante{resteGroupe(ouvert).length===1?"":"s"}</span><b className="mt-2 block text-2xl">{encours.titre}</b>{encours.nombre&&<b className="mt-2 block text-3xl text-[#ac283b]">{encours.nombre} animaux</b>}<p className="mt-2 text-base">{encours.texte}</p><button type="button" onClick={()=>traiter(encours.id)} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#275a43] px-4 py-3 text-lg font-black text-white"><Check size={22}/> Simuler : c’est fait</button></div>:<div className="my-4 rounded-2xl bg-[#e4f1de] p-5 text-center"><Check size={44} className="mx-auto text-[#3f8655]"/><b className="mt-2 block text-2xl">Bravo !</b><p className="mt-1 text-base">Cette étape est terminée dans la démo.</p></div>)}
        {ouvert==="pesee"&&<div className="my-4 rounded-2xl bg-[#e7f0e2] p-4"><b className="text-3xl">{pesees} / 24</b><p className="text-base">animaux pesés</p><button type="button" disabled={pesees===24} onClick={()=>setPesees(v=>Math.min(24,v+1))} className="mt-4 min-h-14 w-full rounded-xl bg-[#275a43] text-lg font-black text-white disabled:opacity-40">Simuler une pesée</button></div>}
        {ouvert==="echos"&&<div className="my-4 rounded-2xl bg-[#e3f0f4] p-4"><b className="text-3xl">{echos} restantes</b><button type="button" disabled={echos===0} onClick={()=>setEchos(v=>Math.max(0,v-1))} className="mt-4 min-h-14 w-full rounded-xl bg-[#336d7a] text-lg font-black text-white disabled:opacity-40">Simuler un résultat</button></div>}
        {ouvert==="veille-velage"&&<p className="my-4 rounded-xl bg-[#fff2d6] p-4"><b>7055 · Céleste</b><br/>Terme dans 2 jours. Préparer le capteur.</p>}
        {ouvert==="veille-vaccins"&&<div className="my-4 space-y-2"><p className="rounded-xl bg-[#fff2d6] p-3"><b>Rotavec</b> · 2 fins de fenêtre dans 3 jours</p><p className="rounded-xl bg-[#fff2d6] p-3"><b>Bovigrip</b> · 3 fins de fenêtre dans 2 jours</p><p className="rounded-xl bg-[#e7f0e2] p-3"><b>MHE</b> · 12 prêts</p><p className="rounded-xl bg-[#e7f0e2] p-3"><b>Nasalgen</b> · 4 prêts</p></div>}
        {ouvert==="veille-soins"&&<p className="my-4 rounded-xl bg-[#e7f0e2] p-4"><b>7081 · Nina</b><br/>Contrôle dans 4 jours.</p>}
        {ouvert==="identification"&&<p className="my-4 rounded-xl bg-[#e7f0e2] p-4">3 veaux à boucler : 8001, 8002, 8003.</p>}
        {ouvert==="notes"&&<p className="my-4 rounded-xl bg-[#e7f0e2] p-4">9 sevrages et tarissements<br/>23 vaches à revoir en reproduction<br/>1 note terrain</p>}
        <button type="button" onClick={()=>setOuvert(null)} className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-[#cbdacb] bg-white px-3 py-3 text-lg font-black"><ArrowLeft size={20}/> Retour à mon tour</button>
      </section>
    </div>}
  </main>
}
