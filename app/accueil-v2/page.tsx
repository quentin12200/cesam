"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Baby, Check, ChevronRight, ClipboardList, RefreshCw, Scissors, Stethoscope, Syringe, Tag, X } from "lucide-react";

type Vaccin = { id: string; nom: string; sigle: string; groupe: "Adultes" | "Veaux"; total: number; jour: number | null; urgent?: number; type: string };
const vaccins: Vaccin[] = [
  { id: "crypto", nom: "Cryptium", sigle: "CR", groupe: "Adultes", total: 6, jour: 0, urgent: 6, type: "Rappel" },
  { id: "rotavec", nom: "Rotavec", sigle: "RV", groupe: "Adultes", total: 9, jour: 3, urgent: 2, type: "Fin de fenêtre" },
  { id: "fco", nom: "FCO3", sigle: "FCO3", groupe: "Adultes", total: 0, jour: null, type: "À jour" },
  { id: "mhe", nom: "MHE", sigle: "MHE", groupe: "Veaux", total: 12, jour: null, type: "Prêts" },
  { id: "bg", nom: "Bovigrip", sigle: "BG", groupe: "Veaux", total: 8, jour: 2, urgent: 3, type: "Fin de fenêtre" },
  { id: "na", nom: "Nasalgen", sigle: "NA", groupe: "Veaux", total: 4, jour: null, type: "Prêts" },
];

type Action = { id: string; titre: string; detail: string; jour: number; note: string };
const actions: Action[] = [
  { id: "v1", titre: "7012 · Alizée", detail: "Terme dépassé de 2 jours", jour: 0, note: "Vache à surveiller. Capteur posé." },
  { id: "v2", titre: "7038 · Brume", detail: "Terme aujourd’hui", jour: 0, note: "Surveillance du vêlage." },
  { id: "v3", titre: "7055 · Céleste", detail: "Terme dans 2 jours", jour: 2, note: "Préparer le capteur." },
  { id: "s1", titre: "7024 · Ambre", detail: "Action prévue aujourd’hui", jour: 0, note: "Exemple d’une action issue d’une échographie : consulter la consigne." },
  { id: "s2", titre: "7081 · Nina", detail: "Contrôle dans 4 jours", jour: 4, note: "Exemple de contrôle programmé." },
  { id: "i1", titre: "8001", detail: "Identification à vérifier", jour: 0, note: "Exemple de bouclage." },
  { id: "i2", titre: "8002", detail: "Identification à vérifier", jour: 0, note: "Exemple de bouclage." },
  { id: "i3", titre: "8003", detail: "Identification à vérifier", jour: 0, note: "Exemple de bouclage." },
];

function quand(jour: number | null) {
  if (jour === null) return "";
  if (jour === 0) return "Aujourd’hui";
  if (jour === 1) return "Demain";
  return `Dans ${jour} j`;
}

export default function AccueilV2() {
  const [horizon, setHorizon] = useState<0 | 7>(0);
  const [termines, setTermines] = useState<string[]>([]);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [poids, setPoids] = useState(15);
  const [echos, setEchos] = useState(5);
  const [fond, setFond] = useState(false);

  const enCours = (id: string) => !termines.includes(id);
  const dansHorizon = (j: number) => j <= horizon;
  const velages = actions.filter(a => a.id.startsWith("v") && enCours(a.id) && dansHorizon(a.jour));
  const soins = actions.filter(a => a.id.startsWith("s") && enCours(a.id) && dansHorizon(a.jour));
  const imminents = vaccins.filter(v => enCours(v.id) && v.total && v.jour !== null && dansHorizon(v.jour)).sort((a,b)=>(a.jour??99)-(b.jour??99));
  const urgentsJour = actions.filter(a => !a.id.startsWith("i") && a.jour === 0 && enCours(a.id)).length + vaccins.filter(v => v.jour === 0 && enCours(v.id)).length;
  const urgentVelage = velages.some(a => a.jour === 0);
  const urgentVaccin = imminents.some(v => v.jour === 0);
  const groupes = Number(velages.length > 0) + Number(soins.length > 0) + Number(imminents.length > 0);
  const totalActionsJour = 4;
  const faites = Math.max(0, totalActionsJour - urgentsJour);
  const identification = actions.filter(a => a.id.startsWith("i") && enCours(a.id));
  const vaccinChoisi = vaccins.find(v => v.id === ouvert);
  const estSoins = ouvert === "soins";
  const estVelages = ouvert === "velages";
  const estIdentification = ouvert === "identification";
  const actives = estSoins ? soins : estVelages ? velages : estIdentification ? identification : [];
  function simuler(id: string) {
    setTermines(prev => prev.includes(id) ? prev : [...prev, id]);
  }
  function reset() {
    setTermines([]); setPoids(15); setEchos(5); setHorizon(0); setOuvert(null); setFond(false);
  }

  return (
    <main className="mx-auto max-w-[74rem] px-4 pb-20 pt-5 text-[#163b32] sm:px-7 lg:px-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-1.5 text-xs font-semibold text-[#5b7167] hover:underline"><ArrowLeft size={15}/> Accueil actuel</Link>
        <span className="rounded-full bg-[#f0e8d9] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#7b5d31]">Labo · prototype V2</span>
      </div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-[#718078]">Un aperçu, pas une liste.</p><h1 className="mt-1 text-4xl font-semibold leading-none tracking-[-.065em] sm:text-5xl">Ma journée<span className="text-[#b18a45]">.</span></h1></div>
        <div className="flex rounded-full border border-[#dce4da] bg-white p-1 text-xs font-bold">
          <button type="button" onClick={()=>setHorizon(0)} aria-pressed={horizon===0} className={`min-h-9 rounded-full px-3 transition ${horizon===0?"bg-[#204a3e] text-white":"text-[#62736a]"}`}>Aujourd’hui</button>
          <button type="button" onClick={()=>setHorizon(7)} aria-pressed={horizon===7} className={`min-h-9 rounded-full px-3 transition ${horizon===7?"bg-[#204a3e] text-white":"text-[#62736a]"}`}>7 jours</button>
        </div>
      </header>

      <section className="overflow-hidden rounded-[1.7rem] border border-[#dce4db] bg-white shadow-sm">
        <div className="relative flex items-center justify-between gap-4 overflow-hidden bg-[#21483c] px-5 py-5 text-white sm:px-7">
          <div className="relative z-10"><div className="flex items-center gap-2 text-xs font-medium text-[#d9e7da]"><span className={`h-2 w-2 rounded-full ${groupes ? "bg-[#f3b49b]" : "bg-[#92d1ac]"}`}/>{horizon===0?"À traiter aujourd’hui":"À surveiller cette semaine"}</div><div className="mt-1.5 flex flex-wrap items-baseline gap-2"><strong className="text-6xl font-semibold leading-none tracking-[-.095em] tabular-nums">{groupes}</strong><span className="text-xl font-medium">{groupes===1?"priorité":"priorités"}</span></div><p className="mt-2 text-xs text-[#c5dbcc]">{groupes ? "Les échéances importantes ressortent ici." : "Tu as traité les priorités de cette période."}</p></div>
          <div className="relative z-10 grid size-[5.5rem] shrink-0 place-items-center rounded-full p-1.5 sm:size-28" style={{background:`conic-gradient(#9cd5a5 ${faites/totalActionsJour*100}%, #537467 0deg)`}}><div className="grid h-full w-full place-content-center rounded-full bg-[#21483c] text-center"><b className="text-xl tabular-nums">{faites}/{totalActionsJour}</b><span className="text-[10px] text-[#c5dbcc]">traitées ce jour</span></div></div>
          <div className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border-[34px] border-white/[.04]"/>
        </div>
        <div className="divide-y divide-[#e8ece6] lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {velages.length>0&&<button type="button" onClick={()=>setOuvert("velages")} className="group flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-[#fcf4f2] sm:px-5"><span className={`grid size-11 shrink-0 place-items-center rounded-[.85rem] ${urgentVelage?"bg-[#fde8e8] text-[#b72535]":"bg-[#fff0c8] text-[#87550b]"}`}><Baby size={23}/></span><span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-sm font-bold">Vêlages <b className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${urgentVelage?"bg-[#b72535] text-white":"bg-[#f4b433] text-[#543200]"}`}>{velages.length}</b></span><span className={`mt-1 block truncate text-xs font-semibold ${urgentVelage?"text-[#b72535]":"text-[#87550b]"}`}>{velages[0].titre} · {velages[0].detail}</span></span><ChevronRight size={18} className="shrink-0 text-[#9bad9f]"/></button>}
          {imminents.length>0&&<button type="button" onClick={()=>setOuvert("vaccins")} className="group flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-[#fcf4f2] sm:px-5"><span className={`grid size-11 shrink-0 place-items-center rounded-[.85rem] ${urgentVaccin?"bg-[#fde8e8] text-[#b72535]":"bg-[#fff0c8] text-[#87550b]"}`}><Syringe size={22}/></span><span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-sm font-bold">Vaccins <b className={`rounded-full px-2 py-0.5 text-xs ${urgentVaccin?"bg-[#b72535] text-white":"bg-[#f4b433] text-[#543200]"}`}>{imminents.length}</b></span><span className={`mt-1 block text-xs font-semibold ${urgentVaccin?"text-[#b72535]":"text-[#87550b]"}`}>{imminents[0].nom} · {imminents[0].urgent ?? imminents[0].total} {imminents[0].type.toLowerCase()} {quand(imminents[0].jour).toLowerCase()}</span></span><ChevronRight size={18} className="shrink-0 text-[#9bad9f]"/></button>}
          {soins.length>0&&<button type="button" onClick={()=>setOuvert("soins")} className="group flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-[#fff8e6] sm:px-5"><span className="grid size-11 shrink-0 place-items-center rounded-[.85rem] bg-[#fff0c8] text-[#87550b]"><Stethoscope size={22}/></span><span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-sm font-bold">Soins <b className="rounded-full bg-[#f4b433] px-2 py-0.5 text-xs text-[#543200]">{soins.length}</b></span><span className="mt-1 block text-xs font-semibold text-[#87550b]">{soins[0].titre} · {soins[0].detail}</span></span><ChevronRight size={18} className="shrink-0 text-[#9bad9f]"/></button>}
          {groupes===0&&<div className="flex items-center gap-3 px-5 py-5 text-sm font-semibold text-[#2a7753] lg:col-span-3"><Check size={20}/> Tout est à jour pour la période choisie.</div>}
        </div>
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.05fr_1fr]">
        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-bold tracking-tight">Tes séances</h2><span className="text-xs font-medium text-[#718078]">Accès direct</span></div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <button type="button" onClick={()=>setOuvert("pesee")} className="group flex min-h-36 flex-col rounded-[1.3rem] bg-[#e6ede1] p-4 text-left transition hover:bg-[#dce7d7]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4f6c59]"><span className="grid size-9 place-items-center rounded-lg bg-white/70 text-sm font-black">KG</span> Pesée en cours <ArrowUpRight size={17} className="ml-auto"/></div><div className="mt-2 flex items-baseline gap-2"><b className="text-4xl leading-none tracking-[-.07em] tabular-nums">{poids}</b><span className="text-xs font-semibold">/ 24 pesés</span></div><div className="mt-auto pt-3"><div className="h-1.5 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-[#398461] transition-all" style={{width:`${Math.min(100,poids/24*100)}%`}}/></div><span className="mt-1.5 block text-xs font-bold">Reprendre la séance</span></div>
            </button>
            <button type="button" onClick={()=>setOuvert("echos")} className="group flex min-h-36 flex-col rounded-[1.3rem] border border-[#dce4db] bg-white p-4 text-left transition hover:bg-[#f4f7f1]"><div className="flex items-center gap-2 text-xs font-semibold text-[#4f6c59]"><span className="grid size-9 place-items-center rounded-lg bg-[#edf1e8]"><RefreshCw size={18}/></span> Échographies <ArrowUpRight size={17} className="ml-auto"/></div><div className="mt-3 flex items-baseline gap-2"><b className="text-4xl leading-none tracking-[-.07em] tabular-nums">{echos}</b><span className="text-xs font-semibold">à faire</span></div><span className="mt-auto pt-3 text-xs font-bold">Saisir les résultats</span></button>
          </div>
          <div className="mt-5 rounded-[1.3rem] border border-[#dce4db] bg-white p-3.5">
            <h2 className="mb-1.5 text-sm font-bold">À suivre</h2>
            <button type="button" onClick={()=>setOuvert("identification")} className="flex w-full items-center gap-2.5 rounded-lg px-1 py-2.5 text-left hover:bg-[#f4f7f1]"><Tag size={17} className="shrink-0 text-[#63786b]"/><span className="min-w-0 flex-1 text-xs font-semibold">Identification</span><b className="text-sm tabular-nums">{identification.length}</b><ChevronRight size={15}/></button>
            <button type="button" onClick={()=>setFond(!fond)} aria-expanded={fond} className="flex w-full items-center gap-2.5 rounded-lg border-t border-[#e8ece6] px-1 py-2.5 text-left hover:bg-[#f4f7f1]"><ClipboardList size={17} className="shrink-0 text-[#63786b]"/><span className="min-w-0 flex-1 text-xs font-semibold">Autres suivis du troupeau</span><ChevronRight size={15} className={fond?"rotate-90":""}/></button>
            {fond&&<div className="space-y-2 border-t border-[#e8ece6] pt-2 text-xs text-[#536c5d]"><p className="flex items-center gap-2"><Scissors size={15}/> 9 sevrages et tarissements</p><p>23 vaches à revoir en reproduction</p><p>1 note terrain</p></div>}
          </div>
        </section>

        <section className="rounded-[1.5rem] border border-[#dce4db] bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-2 flex items-start justify-between gap-2"><div><h2 className="text-lg font-bold tracking-tight">Vaccinations</h2><p className="mt-0.5 text-xs text-[#6b7b71]">Prêts · rappels · dates limites</p></div><button type="button" onClick={()=>setOuvert("vaccins")} aria-label="Voir toutes les vaccinations" className="rounded-full border border-[#dce4db] p-2 text-[#315d49]"><ArrowUpRight size={17}/></button></div>
          {(["Adultes","Veaux"] as const).map(groupe=><div key={groupe} className="border-t border-[#edf0eb] py-3"><p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-[#718078]">{groupe}</p><div className="grid grid-cols-3 gap-1.5">
            {vaccins.filter(v=>v.groupe===groupe).map(v=>{
              const actif=enCours(v.id)&&v.total>0;
              const rouge=actif&&v.jour===0; const ambre=actif&&v.jour!==null&&v.jour>0&&v.jour<=3;
              return <button type="button" key={v.id} onClick={()=>setOuvert(v.id)} className="flex min-w-0 flex-col items-center rounded-xl p-1 text-center transition hover:bg-[#f7f9f5]"><span className={`relative grid size-[3.55rem] place-items-center rounded-[1.1rem] border text-lg font-black tracking-tighter ${rouge?"border-[#f4bfc2] bg-[#fde8e8] text-[#b72535]":ambre?"border-[#f3d37d] bg-[#fff1cc] text-[#87550b]":"border-[#dce4db] bg-[#edf2e8] text-[#316544]"}`}><span className={v.sigle.length>3?"text-sm":""}>{v.sigle}</span><b className={`absolute -right-2 -top-1.5 grid min-h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs ring-2 ring-white ${rouge?"bg-[#bf2638] text-white":ambre?"bg-[#ffb62e] text-[#513100]":"bg-[#2d8056] text-white"}`}>{actif?v.total:<Check size={13}/>}</b></span><b className="mt-1.5 text-xs">{v.nom}</b><span className={`text-[10px] leading-tight ${rouge?"font-bold text-[#b72535]":ambre?"font-semibold text-[#87550b]":"text-[#63786b]"}`}>{!actif?"À jour":v.jour===null?"Prêts":v.type==="Rappel"?quand(v.jour):`${v.urgent} fin ${quand(v.jour).toLowerCase()}`}</span></button>
            })}
          </div></div>)}
        </section>
      </div>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#d0dacc] px-3 py-3 text-xs text-[#718078]"><p>Exemple fictif, aucune donnée du troupeau modifiée.</p><button type="button" onClick={reset} className="font-bold text-[#315d49] underline">Réinitialiser la démo</button></footer>

      {ouvert&&<div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#102820]/45 p-2 sm:items-center" onClick={()=>setOuvert(null)}>
        <section role="dialog" aria-modal="true" aria-label="Détail de la simulation" className="max-h-[85dvh] w-full max-w-lg overflow-auto rounded-[1.5rem] bg-white p-5 shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="mb-4 flex items-start justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#8a795c]">Simulation uniquement</p><h2 className="mt-1 text-xl font-black tracking-tight">{estVelages?"Vêlages":estSoins?"Soins programmés":estIdentification?"Identification":ouvert==="pesee"?"Séance de pesée":ouvert==="echos"?"Séance d’échographie":vaccinChoisi?.nom??"Vaccinations"}</h2></div><button type="button" onClick={()=>setOuvert(null)} aria-label="Fermer" className="grid size-10 place-items-center rounded-full bg-[#edf2e8]"><X size={20}/></button></div>
          {actives.map(a=><div key={a.id} className="mb-2 rounded-xl border border-[#e0e8df] p-3"><b className="text-sm">{a.titre}</b><p className="mt-1 text-xs font-semibold text-[#b72535]">{a.detail}</p><p className="mt-2 text-xs text-[#63786b]">{a.note}</p><button type="button" onClick={()=>simuler(a.id)} className="mt-3 rounded-lg bg-[#275b46] px-3 py-2 text-xs font-bold text-white">Simuler : traité</button></div>)}
          {(estVelages||estSoins||estIdentification)&&!actives.length&&<p className="text-sm text-[#397657]">Tout est traité dans cette simulation.</p>}
          {(ouvert==="vaccins"||vaccinChoisi)&&<div className="space-y-2">{(vaccinChoisi?[vaccinChoisi]:vaccins.filter(v=>v.total>0&&enCours(v.id)&&v.jour!==null&&dansHorizon(v.jour))).map(v=><div key={v.id} className="rounded-xl border border-[#e0e8df] p-3"><div className="flex items-center justify-between gap-2"><b>{v.nom}</b><span className="text-xs font-semibold">{enCours(v.id)?v.total:0} à faire</span></div><p className="mt-1 text-xs text-[#63786b]">{v.type}{v.jour!==null?` · ${quand(v.jour)} · ${v.urgent??v.total} concernés à cette date`:""}</p>{enCours(v.id)&&v.total>0&&<button type="button" onClick={()=>simuler(v.id)} className="mt-3 rounded-lg bg-[#275b46] px-3 py-2 text-xs font-bold text-white">Simuler : lot traité</button>}</div>)}{ouvert==="vaccins"&&!imminents.length&&<p className="text-sm text-[#397657]">Aucune échéance vaccinale sur cette période.</p>}</div>}
          {ouvert==="pesee"&&<div><p className="text-3xl font-bold">{poids} / 24</p><div className="mt-2 h-2 rounded-full bg-[#e6ede1]"><div className="h-full rounded-full bg-[#398461] transition-all" style={{width:`${poids/24*100}%`}}/></div><button type="button" disabled={poids===24} onClick={()=>setPoids(v=>Math.min(24,v+1))} className="mt-4 rounded-lg bg-[#275b46] px-3 py-2 text-sm font-bold text-white disabled:opacity-40">Simuler une pesée</button></div>}
          {ouvert==="echos"&&<div><p className="text-3xl font-bold">{echos} restantes</p><button type="button" disabled={echos===0} onClick={()=>setEchos(v=>Math.max(0,v-1))} className="mt-4 rounded-lg bg-[#275b46] px-3 py-2 text-sm font-bold text-white disabled:opacity-40">Simuler un résultat</button></div>}
          <button type="button" onClick={()=>setOuvert(null)} className="mt-4 w-full rounded-xl border border-[#dce4db] px-3 py-3 text-sm font-bold">Retour à ma journée</button>
        </section>
      </div>}
    </main>
  );
}
