import Link from "next/link";
import { ChevronRight, Sprout } from "lucide-react";
import { renewalAdvice, type OwnPerformance } from "@/lib/renewal-decision";
import type { HerdMaternalRow } from "@/lib/maternal-herd";

export default function RenewalCandidatePanel({ maternal, conflict, own, category }: {maternal:HerdMaternalRow|null;conflict:boolean;own:OwnPerformance;category:string}){
 const advice=renewalAdvice(maternal,conflict);
 const badges={priority:"bg-emerald-100 text-emerald-900",positive:"bg-teal-50 text-teal-900",review:"bg-amber-100 text-amber-950",insufficient:"bg-slate-100 text-slate-700"};
 const labels={priority:"À regarder en priorité",positive:"Atout repéré",review:"À examiner",insufficient:"Données à compléter"};
 const fmt=(n:number|null,unit="")=>n===null?"—":Math.round(n).toLocaleString("fr-FR")+unit;
 const m=maternal;
 const signed=(n:number|null)=>n===null?"—":(n>=0?"+":"")+Math.round(n)+" %";
 return <section aria-labelledby="titre-renouvellement" className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-3 text-sm text-slate-800 shadow-sm sm:p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="titre-renouvellement" className="flex items-center gap-1.5 text-lg font-bold text-emerald-950"><Sprout size={20}/> Renouvellement</h2>{category==="PRESELECTION_GENISSE"&&<span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Présélectionnée</span>}</div>
  <div className={"rounded-xl p-3 "+badges[advice.level]}><p className="text-[11px] font-semibold">Avis provisoire · performances de la mère</p><p className="text-base font-black">{labels[advice.level]}</p>{advice.strengths.length>0&&<p className="mt-1 text-xs font-semibold">{advice.strengths.join(" · ")}</p>}{advice.warnings.length>0&&<p className="mt-1 text-xs font-semibold text-amber-900">Vigilance : {advice.warnings.join(" · ")}</p>}</div>
  {m&&!conflict?<><div className="flex flex-wrap items-center justify-between gap-1"><h3 className="font-bold text-emerald-950">Mère · {m.nutrav} {m.name}</h3><Link href={"/troupeau/"+encodeURIComponent(m.nutrav)+"?onglet=performances&perf=bilan"} className="text-xs font-bold text-emerald-800 underline">Bilan de la mère</Link></div>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
   <Metric label="IVV" value={fmt(m.ivv," j")} sub={m.ivvCount+" intervalle(s)"}/>
   <Metric label="PJV vs comparables" value={signed(m.growth)} sub={m.growthCount+" veau(x) comparés"}/>
   <Metric label="Veaux vivants" value={m.living===null?"—":m.living+"/"+m.knownBirths} sub={m.knownBirths+" naissances renseignées"}/>
   <Metric label="Vêlages difficiles" value={m.knownDifficult?m.difficult+"/"+m.knownDifficult:"—"} sub={m.knownDifficult?"conditions renseignées":"pas de recul"}/>
  </div></>:<p className="text-xs text-slate-600">{conflict?"Filiation à vérifier avant de donner un avis.":"Aucun bilan maternel fiable pour le moment."}</p>}
  <div className="border-t border-slate-100 pt-2"><h3 className="mb-1 font-bold text-emerald-950">Croissance de la génisse</h3><div className="grid grid-cols-2 gap-2"><Metric label="Dernière pesée" value={fmt(own.weight," kg")} sub={own.ageDays===null?"non renseignée":"à "+own.ageDays+" j"}/><Metric label="GMQ réel" value={fmt(own.gmq," g/j")} sub={own.gmqDays===null?"pas de période mesurée":own.gmqDays+" jours mesurés"}/></div></div>
  <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Génétique : index officiels non importés. {advice.missing.length>0&&<>{advice.missing.join(" · ")}.</>}</p>
  <Link href="/troupeau/renouvellement?vue=choix" className="flex min-h-11 items-center justify-between rounded-xl bg-emerald-900 px-3 text-sm font-bold text-white">Comparer toutes les candidates <ChevronRight size={17}/></Link>
 </section>;
}
function Metric({label,value,sub}:{label:string;value:string;sub:string}){
 return <div className="min-w-0 rounded-xl bg-emerald-50/60 p-2"><p className="text-xs text-slate-600">{label}</p><p className="mt-1 text-lg font-black tabular-nums text-emerald-950">{value}</p><p className="text-[11px] leading-tight text-slate-500">{sub}</p></div>;
}
