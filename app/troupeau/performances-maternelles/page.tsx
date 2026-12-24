import Link from "next/link";
import { ArrowLeft, ChevronRight, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { herdMaternalRows, rankRows, rankValue, selectHerdRows, type HerdScope, type HerdPeriod, type HerdSort } from "@/lib/maternal-herd";
import { saleWeightQualities } from "@/lib/sale-weight-quality-data";

export const dynamic = "force-dynamic";
const path="/troupeau/performances-maternelles";
const fmt=(n:number|null,suffix="")=>n===null?"—":Math.round(n).toLocaleString("fr-FR")+suffix;
const money=(n:number|null)=>n===null?"—":n.toLocaleString("fr-FR",{style:"currency",currency:"EUR",minimumFractionDigits:0,maximumFractionDigits:2});
const percent=(n:number|null)=>n===null?"—":(n>=0?"+":"")+Math.round(n)+" %";
const columns="lg:grid-cols-[minmax(0,1.3fr)_minmax(0,.9fr)_minmax(0,.85fr)_minmax(0,1fr)_minmax(0,.9fr)_minmax(0,1fr)_minmax(0,1.25fr)]";
type Filters={scope:HerdScope;periode:HerdPeriod;tri:HerdSort;alertes:boolean};
function url(f:Filters){return path+"?"+new URLSearchParams({scope:f.scope,periode:f.periode,tri:f.tri,...(f.alertes?{alertes:"1"}:{})}).toString();}
function Filter({href,active,children}:{href:string;active:boolean;children:React.ReactNode}){
  return <Link href={href} prefetch={false} aria-current={active?"page":undefined} className={"inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-bold transition "+(active?"bg-emerald-950 text-white":"bg-[#edf3ef] text-emerald-950 hover:bg-emerald-100")}>{children}</Link>;
}
function Metric({label,value,detail,positive}:{label:string;value:string;detail?:string;positive?:boolean}){
  return <div className="min-w-0 rounded-lg bg-[#f5f7f3] px-2 py-1.5 lg:bg-transparent lg:p-0">
    <p className="text-[11px] font-semibold leading-tight text-slate-600 lg:hidden">{label}</p>
    <p className={"mt-0.5 break-words text-base font-black tabular-nums leading-tight "+(positive===undefined?"text-emerald-950":positive?"text-emerald-800":"text-amber-900")}>{value}</p>
    {detail&&<p className="mt-0.5 text-[10px] leading-tight text-slate-600">{detail}</p>}
  </div>;
}
export default async function MaternalHerd({searchParams}:{searchParams:Promise<{scope?:string;periode?:string;tri?:string;alertes?:string}>}){
  const search=await searchParams;
  const f:Filters={scope:search.scope==="archives"||search.scope==="toutes"?search.scope:"presentes",periode:search.periode==="career"?"career":"recent",tri:search.tri==="croissance"||search.tri==="kg"||search.tri==="numero"?search.tri:"ivv",alertes:search.alertes==="1"};
  const calf={id:true,mereId:true,nunati:true,numeroNational:true,nutrav:true,nobovi:true,danais:true,sexbov:true,statut:true,categorie:true,estGenisse:true,sevreFait:true,dateSevrage:true,
    pesees:{select:{date:true,poids:true}},sortie:{select:{date:true,type:true,categorieSortie:true,modeVente:true,poids:true,poidsVif:true,poidsVifVente:true,poidsCarcasse:true,acheteur:true,prixDefinitifHT:true,notes:true}}} as const;
  const [herd,qualities]=await Promise.all([
    prisma.animal.findMany({where:{sexbov:"F",OR:[{velagesVache:{some:{}}},{veaux:{some:{}}},{statut:"ACTIF",categorie:{in:["VACHE","ENGRAISSEMENT","A_ENGRAISSER"]}}]},
      select:{id:true,nutrav:true,nobovi:true,danais:true,statut:true,notes:true,race:true,sortie:{select:{date:true}},veaux:{select:calf},
        velagesVache:{select:{id:true,date:true,qualificatif:true,sousType:true,nombreVeaux:true,jumeaux:true,notes:true,pereNom:true,veau:{select:calf},veauxDetails:{select:{id:true,statut:true,nunati:true,nutrav:true,nom:true,sexe:true,animal:{select:calf}}}}}}},
    ),
    saleWeightQualities()
  ]);
  const all=herdMaternalRows(herd,new Date(),f.periode,qualities);
  const scopeRows=selectHerdRows(all,f.scope,f.tri);
  const rows=selectHerdRows(all,f.scope,f.tri,f.alertes);
  const rank=f.alertes?new Map<string,number>():rankRows(rows,f.tri);
  const ranked=rows.filter(r=>rankValue(r,f.tri)!==null).length;
  const nIvv=scopeRows.filter(r=>r.ivvCount>=2&&r.ivv!==null).length;
  const nGrowth=scopeRows.filter(r=>r.growth!==null).length;
  const nKg=scopeRows.filter(r=>r.kgYear!==null).length;
  const nWatch=scopeRows.filter(r=>r.reasons.length>0).length;
  return <div className="mx-auto max-w-7xl space-y-3 bg-[#faf8f4] px-2 pb-10 pt-2 text-sm text-slate-800 sm:px-4">
    <div className="flex items-center justify-between gap-2">
      <Link href="/troupeau" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-emerald-950"><ArrowLeft size={18}/> Troupeau</Link>
      <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-950"><TrendingUp size={13}/> Bilan maternel</span>
    </div>
    <section className="rounded-2xl bg-[#005449] p-3.5 text-white shadow-sm sm:p-5">
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Les mères du troupeau</h1>
      <p className="mt-1 text-xs text-emerald-100 sm:text-sm">Reproduction, croissance des veaux et ventes documentées</p>
      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {[[scopeRows.length,"Mères suivies"],[nIvv,"IVV · recul suffisant"],[nGrowth,"Croissance comparable"],[nKg,"Kg/an calculables"]].map(([n,label])=><div key={label} className="rounded-xl bg-white/10 px-2.5 py-2"><p className="text-2xl font-black tabular-nums">{n}</p><p className="text-[11px] leading-tight text-emerald-100">{label}</p></div>)}
      </div>
    </section>
    <section className="space-y-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-emerald-950/10" aria-label="Filtres du bilan">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mères">
        {([["presentes","Présentes"],["archives","Archives"],["toutes","Toutes"]] as const).map(([v,label])=><Filter key={v} href={url({...f,scope:v})} active={f.scope===v}>{label}</Filter>)}
        <Filter href={url({...f,alertes:!f.alertes})} active={f.alertes}>À examiner · {nWatch}</Filter>
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Période">
        <span className="mr-1 text-xs font-bold text-slate-600">Période</span>
        {([["recent","3 ans"],["career","Carrière"]] as const).map(([v,label])=><Filter key={v} href={url({...f,periode:v})} active={f.periode===v}>{label}</Filter>)}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Trier par">
        <span className="mr-1 text-xs font-bold text-slate-600">Trier par</span>
        {([["ivv","Régularité"],["croissance","Croissance"],["kg","Kg/an fiables"],["numero","N°"]] as const).map(([v,label])=><Filter key={v} href={url({...f,tri:v})} active={f.tri===v}>{label}</Filter>)}
      </div>
      <p className="text-xs text-slate-500">{rows.length} mères affichées{rank.size>0?" · "+ranked+" classables pour ce critère":""}. Les poids de lot ne comptent pas dans les performances individuelles.</p>
    </section>
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-emerald-950/10" aria-label="Tableau comparatif des mères">
      <div className={"hidden gap-2 border-b border-slate-200 bg-[#edf3ef] p-3 text-[11px] font-bold text-emerald-950 lg:grid "+columns}><span>Mère</span><span>IVV moyen</span><span>Veaux vivants</span><span>PJV payable</span><span>Vs comparables</span><span>Kg payables / an</span><span>Ventes rattachées HT</span></div>
      {!rows.length&&<p className="p-4 text-slate-600">Aucune mère ne correspond à ces filtres.</p>}
      {rows.map(r=><Link key={r.id} prefetch={false} href={"/troupeau/"+encodeURIComponent(r.nutrav)+"?onglet=performances&perf=bilan&perfPeriode="+f.periode} className={"grid grid-cols-2 items-start gap-1.5 border-b border-slate-100 p-2.5 last:border-0 hover:bg-[#f6faf6] focus-visible:outline-2 focus-visible:outline-emerald-700 sm:p-3 lg:items-center lg:gap-2 "+columns}>
        <div className="col-span-2 flex min-w-0 items-center gap-2 lg:col-span-1">
          <div className="flex min-w-12 shrink-0 items-center justify-center rounded-lg bg-[#edfa83] px-2 py-1.5 text-base font-black text-emerald-950">{r.nutrav}</div>
          <div className="min-w-0 flex-1"><p className="break-words font-bold text-emerald-950">{r.name??"Sans nom"}{rank.has(r.id)&&<span className="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-950">#{rank.get(r.id)}</span>}</p>
            <p className="text-[10px] text-slate-500">{r.calvings} vêlage(s){!r.active?" · archive":""}</p></div><ChevronRight size={16} className="shrink-0 text-emerald-800"/>
        </div>
        <Metric label="IVV moyen" value={fmt(r.ivv," j")} detail={r.ivvCount+" IVV"+(r.ivvCount<2?" · recul limité":"")}/>
        <Metric label="Veaux vivants" value={fmt(r.living)} detail={r.knownBirths+"/"+r.births+" naiss. renseignées"}/>
        <Metric label="PJV payable" value={fmt(r.pjv," g/j")} detail={r.payableCount+" veau(x)"+(r.lotCount?" · "+r.lotCount+" lot(s) exclu(s)":"")}/>
        <Metric label="Vs comparables" value={percent(r.growth)} detail={r.growthCount+" veau(x) comparable(s)"} positive={r.growth===null?undefined:r.growth>=0}/>
        <Metric label="Kg payables / an" value={fmt(r.kgYear," kg")} detail={r.kgYear===null?"Recul ou données limités":undefined}/>
        <Metric label="Ventes rattachées HT" value={money(r.revenueHT)} detail={r.pricedCount+"/"+r.soldCount+" prix HT"+(r.lotPriceCount?" · "+r.lotPriceCount+" lot(s)":"")}/>
        {(r.reasons.length>0||r.uncertainLinks>0)&&<div className="col-span-2 flex flex-wrap gap-1 lg:col-span-7">{r.reasons.map(reason=><span key={reason} className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950">{reason}</span>)}{r.uncertainLinks>0&&<span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">{r.uncertainLinks} lien(s) à vérifier</span>}</div>}
      </Link>)}
    </section>
    <details className="rounded-xl bg-white p-3 text-xs text-slate-600 ring-1 ring-slate-200">
      <summary className="cursor-pointer font-bold text-emerald-950">Comment sont calculées les performances ?</summary>
      <p className="mt-2">Les 3 ans correspondent aux produits nés et aux intervalles de vêlage terminés durant cette période. IVV : classement à partir de deux intervalles. PJV : poids vif payable confirmé, sans poids de naissance inventé. Comparaison avec les veaux de même sexe, campagne, race maternelle renseignée et âge de vente proche (±30 j), trois autres veaux minimum et au moins deux produits comparables par mère.</p>
      <p className="mt-2">Kg/an uniquement si historique de cohortes suffisamment âgées, issues et poids individuels documentés. Les poids moyens de lot possibles ou confirmés, et les filiations contradictoires, sont exclus. Les montants HT restent des ventes rattachées, éventuellement réparties par lot, et ne constituent pas une marge : ils ne sont pas classés. Aucun score global ou conseil automatique de réforme.</p>
    </details>
  </div>;
}
