import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { lireEngraissement } from "@/lib/animal-finishing.mjs";
import { Activity, ArrowUpRight, BadgeCheck, CalendarDays, ChevronRight, CircleAlert, HeartPulse, Scale, TrendingUp } from "lucide-react";
import { career, compareCalf, day, fieldAge, mean, REFERENCE_BLA_2025, type Row } from "@/lib/maternal-career-lab";

const fmt=(n:number|null|undefined,unit="")=>n==null?"—":Math.round(n).toLocaleString("fr-FR")+unit;
const dt=(d:Date|null)=>d?d.toLocaleDateString("fr-FR",{timeZone:"UTC"}):"—";
const pct=(n:number|null)=>n==null?"—":(n>=0?"+":"")+Math.round(n)+" %";
const card="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-emerald-950/10 sm:p-4";
const referenceUrl="https://idele.fr/?cHash=42c640722f2cf43b4bc445ee5589b080&eID=cmis_download&oID=workspace%3A%2F%2FSpacesStore%2F36fb8377-23e7-4b4b-9233-360b030d1f50#page=14";

function Stat({label,value,detail}:{label:string;value:string;detail?:string}){
  return <div className="min-w-0 rounded-xl bg-[#f2f5ef] px-2.5 py-2">
    <p className="text-xs font-semibold text-slate-600">{label}</p><p className="mt-0.5 break-words text-xl font-black tracking-tight tabular-nums text-emerald-950 sm:text-2xl">{value}</p>
    {detail&&<p className="mt-0.5 text-[11px] leading-snug text-slate-600">{detail}</p>}
  </div>;
}
function Proof({label,children}:{label:string;children:React.ReactNode}){
  return <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 last:border-0"><span className="text-slate-600">{label}</span><strong className="text-right text-emerald-950">{children}</strong></div>;
}
function SectionTitle({title,icon:Icon}:{title:string;icon:typeof Activity}){
  return <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-emerald-950"><Icon size={20} aria-hidden="true" className="text-emerald-800"/>{title}</h2>;
}
function outcome(r:Row){
  if(r.contradictory)return {t:"À vérifier",c:"bg-amber-100 text-amber-950"};
  if(r.outcome==="sold")return {t:"Vendu"+(r.sex==="F"?"e":""),c:"bg-emerald-100 text-emerald-950"};
  if(r.outcome==="kept")return {t:"Renouvellement",c:"bg-violet-100 text-violet-950"};
  if(r.outcome==="present")return {t:"Présent"+(r.sex==="F"?"e":""),c:"bg-sky-100 text-sky-950"};
  if(r.outcome==="death")return {t:r.birthStatus==="dead"?"Mort-né":r.deathAfterBirth?"Décès après naissance":"Décès enregistré",c:"bg-stone-200 text-stone-800"};
  if(r.outcome==="other")return {t:"Autre sortie",c:"bg-stone-100 text-stone-800"};
  return {t:"Issue inconnue",c:"bg-slate-100 text-slate-600"};
}

export default async function MaternalCareerLab({id,nutrav,period}:{id:string;nutrav:string;period:"career"|"recent"}){
  const calf={id:true,nunati:true,numeroNational:true,nutrav:true,nobovi:true,danais:true,sexbov:true,statut:true,categorie:true,estGenisse:true,sevreFait:true,dateSevrage:true,
    pesees:{select:{date:true,poids:true}},sortie:{select:{date:true,type:true,categorieSortie:true,modeVente:true,poids:true,poidsVif:true,poidsVifVente:true,poidsCarcasse:true,acheteur:true}}} as const;
  const herd=await prisma.animal.findMany({
    where:{sexbov:"F",OR:[{id},{statut:"ACTIF",OR:[{velagesVache:{some:{}}},{veaux:{some:{}}}]}]},
    select:{id:true,nutrav:true,nobovi:true,danais:true,statut:true,notes:true,race:true,categorie:true,
      sortie:{select:{date:true,type:true,dateDebutEngr:true,poids:true,poidsVifVente:true,poidsCarcasse:true,modeVente:true,prixDefinitifHT:true}},
      pesees:{select:{date:true,poids:true}},veaux:{select:calf},velagesVache:{select:{id:true,date:true,qualificatif:true,sousType:true,nombreVeaux:true,jumeaux:true,notes:true,pereNom:true,
        veau:{select:calf},veauxDetails:{select:{id:true,statut:true,nunati:true,nutrav:true,nom:true,sexe:true,animal:{select:calf}}}}}}
  });
  const now=new Date();
  const stats=herd.map(m=>career(m,now,period));
  const m=stats.find(x=>x.m.id===id),mother=herd.find(x=>x.id===id);if(!m||!mother)return null;
  const others=stats.filter(x=>x.m.id!==id&&x.m.race===m.m.race);
  const peerIvv=others.filter(x=>x.intervals.length>=2&&x.ivv!==null);
  const meanIvvPeers=peerIvv.length>=3?mean(peerIvv.map(x=>x.ivv!)):null;
  const ownKeys=new Set(m.chosen.map(r=>r.key));
  const peerGroups=new Map<string,Row[]>();
  for(const row of others.flatMap(x=>x.chosen)){const group=peerGroups.get(row.key)??[];group.push(row);peerGroups.set(row.key,group);}
  const peers=[...peerGroups.values()].filter(g=>g.length===1&&!ownKeys.has(g[0].key)).map(g=>g[0]);
  const comparisons=m.measured.map(r=>compareCalf(r,peers)).filter(x=>x.delta!==null);
  const growth= comparisons.length>=2?mean(comparisons.map(x=>x.delta!)):null;
  const positives:string[]=[], watch:string[]=[], insufficient:string[]=[];
  if(m.intervals.length>=2&&m.ivv!==null&&m.ivv<=388)positives.push("IVV régulier");
  if(m.lastIvv!==null&&m.lastIvv>406)watch.push("IVV en hausse");
  if(m.difficult>0)watch.push(m.difficult+" vêlage(s) difficile(s)");
  if(m.deadAtBirth+m.deathsAfter>0)watch.push((m.deadAtBirth+m.deathsAfter)+" perte(s) connue(s)");
  if(growth!==null){if(growth>0)positives.push("Veaux performants");if(growth<-5)watch.push("Croissance à examiner");}
  if(m.intervals.length<2)insufficient.push("Moins de 2 intervalles de vêlage");
  if(comparisons.length<2)insufficient.push("Moins de 2 veaux comparables");
  if(m.unknownBirth>0)insufficient.push(m.unknownBirth+" statut(s) à la naissance inconnu(s)");
  if(m.duplicate>0||m.missingCalving>0||m.chosen.some(r=>r.contradictory))insufficient.push("Liens de naissance à vérifier");
  if(m.sold.length>m.measured.length)insufficient.push("Poids vif de vente manquants");
  const url=(p:"career"|"recent")=>"/troupeau/"+encodeURIComponent(nutrav)+"?onglet=performances&perfPeriode="+p;
  const archive="/troupeau/"+encodeURIComponent(nutrav)+"?onglet=performances&perf=ancienne";
  const activeFinishing=mother.statut==="ACTIF" && mother.categorie==="ENGRAISSEMENT";
  const logs=mother.categorie==="ENGRAISSEMENT" ? await prisma.actionLog.findMany({
    where:{type:"PATCH_ANIMAL",reverted:false,OR:[{revertData:{contains:JSON.stringify(mother.id)}},{revertData:{contains:JSON.stringify(mother.nutrav)}}]},
    select:{id:true,createdAt:true,revertData:true},orderBy:[{createdAt:"desc"},{id:"desc"}]
  }) : [];
  const tracked=lireEngraissement(mother,logs).debut;
  const fin=mother.sortie?.date??now;
  const debut=tracked?.confirme ? new Date(tracked.jour+"T12:00:00Z") : mother.statut!=="ACTIF" ? mother.sortie?.dateDebutEngr??null : null;
  const finishing=activeFinishing || (mother.statut!=="ACTIF" && !!debut);
  const measures=debut?mother.pesees.filter(p=>day(p.date)>=day(debut)&&day(p.date)<=day(fin)&&p.poids>0).sort((a,b)=>+a.date-+b.date):[];
  const gain=measures.length>=2&&day(measures.at(-1)!.date)>day(measures[0].date)?Math.round(1000*(measures.at(-1)!.poids-measures[0].poids)/(day(measures.at(-1)!.date)-day(measures[0].date))):null;
  const R=REFERENCE_BLA_2025;
  return <div className="space-y-2.5 text-sm text-slate-800 tabular-nums" aria-label="Bilan de carrière de la mère">
    <section className="rounded-2xl bg-[#005449] px-3.5 py-3 text-white shadow-sm sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-black tracking-tight sm:text-2xl">Bilan de carrière</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-0.5 rounded-lg bg-black/20 p-0.5" role="group" aria-label="Période d’analyse">
            {([["career","Carrière"],["recent","3 ans"]] as const).map(([p,label])=><Link aria-current={period===p?"page":undefined} key={p} href={url(p)} className={"inline-flex min-h-9 items-center rounded-md px-3 text-xs font-bold "+(period===p?"bg-white text-emerald-950":"text-white hover:bg-white/10")}>{label}</Link>)}
          </div>
          <Link href={archive} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/40 px-2 text-xs font-semibold hover:bg-white/10">Ancienne vue <ChevronRight size={14}/></Link>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {[["IVV moyen",fmt(m.ivv," j"),m.intervals.length+" IVV"],["Veaux enregistrés",fmt(m.chosen.length),m.weaned+" sevré(s) connu(s)"],["Kilos vendus",fmt(m.kgKnown," kg vif"),m.measured.length+"/"+m.sold.length+" poids connus"],["PJV à la vente",fmt(m.pjv," g/j"),growth!==null?pct(growth)+" vs comparables":""]].map(([l,v,d])=>
          <div key={l} className="min-w-0 rounded-lg bg-white/10 px-2.5 py-2"><p className="text-[11px] font-medium text-emerald-100">{l}</p><p className="mt-0.5 text-2xl font-black leading-tight">{v}</p>{d&&<p className="mt-0.5 text-[10px] leading-snug text-emerald-100">{d}</p>}</div>)}
      </div>
    </section>
    {finishing&&<section className={card}><SectionTitle title={activeFinishing?"Engraissement en cours":"Engraissement de la vache"} icon={Activity}/><div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded-lg bg-[#f2f5ef] px-3 py-2">{debut?<><strong>Début</strong> · {dt(debut)}</>:<>Début à renseigner{tracked?.jour ? ` · classement le ${tracked.jour.split("-").reverse().join("/")}` : ""}</>}</span>
      {debut&&day(fin)>=day(debut)&&<span className="rounded-lg bg-[#f2f5ef] px-3 py-2"><strong className="text-xl tabular-nums text-emerald-950">{fmt(day(fin)-day(debut)," j")}</strong> · durée</span>}
      {gain!==null&&<span className="rounded-lg bg-[#f2f5ef] px-3 py-2"><strong>{fmt(gain," g/j")}</strong> · GMQ ({measures.length} pesées)</span>}
      {(mother.sortie?.poidsCarcasse!=null||(mother.sortie?.type==="BOUCHERIE"&&mother.sortie.modeVente!=="VIF"&&mother.sortie.poids!=null))&&<span className="rounded-lg bg-[#f2f5ef] px-3 py-2"><strong>{fmt(mother.sortie?.poidsCarcasse??mother.sortie?.poids," kgc")}</strong> · carcasse</span>}
      {mother.sortie?.prixDefinitifHT!=null&&<span className="rounded-lg bg-[#f2f5ef] px-3 py-2"><strong>{mother.sortie.prixDefinitifHT.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</strong> HT</span>}
      {activeFinishing&&<Link href={"/troupeau/"+encodeURIComponent(nutrav)+"?onglet=identite#categorie-conduite"} className="ml-auto inline-flex min-h-9 items-center font-semibold text-emerald-800 underline">{debut?"Modifier la date":"Renseigner la date"}</Link>}
    </div></section>}
    {(positives.length>0||watch.length>0||insufficient.length>0)&&<div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-950/10 bg-white px-3 py-2">
      {positives.map(x=><span key={x} className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900"><BadgeCheck size={14}/>{x}</span>)}
      {watch.map(x=><span key={x} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-950"><CircleAlert size={14}/>{x}</span>)}
      {insufficient.length>0&&<details className="min-w-0"><summary className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-slate-700">Recul limité · {insufficient.length} point(s) <ChevronRight size={14}/></summary><ul className="mt-1 space-y-0.5 px-2 text-xs text-slate-600">{insufficient.map(x=><li key={x}>{x}</li>)}</ul></details>}
    </div>}
    <div className="grid gap-2.5 lg:grid-cols-2">
      <section className={card}>
        <SectionTitle title="Reproduction" icon={CalendarDays}/>
        <div className={m.lastIvv!==null?"grid grid-cols-2 gap-1.5":"grid gap-1.5"}>
          {m.lastIvv!==null&&<Stat label="Dernier IVV" value={fmt(m.lastIvv," j")}/>}
          <Stat label="Vêlages renseignés" value={fmt(m.calvings.length)} detail={m.difficult+"/"+m.knownDifficult+" difficiles"}/>
        </div>
        {m.recentIntervals.length>0&&<div className="mt-2"><h3 className="mb-1 text-xs font-bold text-emerald-950">Derniers IVV</h3><div className="flex gap-1.5">{m.recentIntervals.map(x=><div key={+x.date} className="flex min-w-0 flex-1 items-baseline justify-center gap-1 rounded-lg bg-stone-100 py-2"><b>{x.days} j</b><span className="text-[10px] text-slate-600">{dt(x.date).slice(3)}</span></div>)}</div></div>}
        {m.ivv!==null&&<div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="rounded-md bg-stone-100 px-2 py-1">Troupeau : <b>{meanIvvPeers!==null?fmt(meanIvvPeers," j"):"—"}</b></span><span className="rounded-md bg-stone-100 px-2 py-1">Blonde 2025 : <b>{R.ivv} j</b></span></div>}
        <div className="mt-3 border-t border-slate-100 pt-2"><h3 className="mb-1 text-xs font-bold text-emerald-950">Survie &nbsp;·&nbsp; sevrage</h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {[["Nés vivants",m.living],["Mort-nés",m.deadAtBirth],["Décès après naissance",m.deathsAfter],["Sevrés connus",m.weaned]].map(([label,n])=><div key={label} className="rounded-lg bg-[#f2f5ef] px-2 py-1.5"><strong className="block text-lg text-emerald-950">{n}</strong><span className="text-[10px] leading-tight text-slate-600">{label}</span></div>)}
          </div>
          {(m.unknownBirth>0||m.calvings.length>m.knownDifficult||m.abortions>0)&&<div className="mt-1.5 flex flex-wrap gap-1 text-[11px] text-slate-600">{m.unknownBirth>0&&<span className="rounded bg-stone-100 px-1.5 py-0.5">Naissance inconnue : {m.unknownBirth}</span>}{m.calvings.length>m.knownDifficult&&<span className="rounded bg-stone-100 px-1.5 py-0.5">Conditions inconnues : {m.calvings.length-m.knownDifficult}</span>}{m.abortions>0&&<span className="rounded bg-stone-100 px-1.5 py-0.5">Avortements : {m.abortions}</span>}</div>}
        </div>
      </section>
      <section className={card}>
        <SectionTitle title="Production des veaux" icon={Scale}/>
        <div className="grid grid-cols-2 gap-1.5">
          <Stat label="Poids moyen de vente" value={fmt(m.avgWeight," kg")} detail={m.measured.length?m.measured.length+" poids vifs":undefined}/>
          <Stat label="Âge moyen de vente" value={fieldAge(m.avgSaleAge)??"—"}/>
          <Stat label="Kg vendus / an" value={fmt(m.kgPerYear," kg/an")} detail={m.kgPerYear===null?"Recul insuffisant":m.maturedCount+" produits documentés"}/>
          <Stat label="Filles gardées" value={fmt(m.kept)} detail={m.other>0?m.other+" autres sorties":undefined}/>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 rounded-lg bg-[#edf4ee] px-3 py-2">
          <span className="text-xs font-semibold text-emerald-950">Croissance vs comparables</span>
          <span className="font-bold text-emerald-950">{growth!==null?pct(growth):"—"} <small className="font-medium text-slate-600">· {comparisons.length} produit(s)</small></span>
        </div>
        {(m.patMale.length>0||m.patFemale.length>0)&&<div className="mt-2 grid grid-cols-2 gap-1.5">{m.patMale.length>0&&<Stat label="210 j · mâles" value={fmt(mean(m.patMale)," kg")} detail={m.patMale.length+" poids · réf. 303 kg"}/>}{m.patFemale.length>0&&<Stat label="210 j · femelles" value={fmt(mean(m.patFemale)," kg")} detail={m.patFemale.length+" poids · réf. 279 kg"}/>}</div>}
      </section>
    </div>
    <section className={card}>
      <SectionTitle title="Produits" icon={TrendingUp}/>
      <div className="hidden grid-cols-[1.4fr_1.2fr_1fr_1fr] gap-3 border-b border-slate-200 px-1 pb-1.5 text-xs font-semibold text-slate-500 sm:grid"><span>Veau · naissance</span><span>Sortie / statut</span><span>Poids · PJV vente</span><span>Vs comparables</span></div>
      {!m.chosen.length&&<p className="p-2 text-xs text-slate-600">Aucun produit documenté.</p>}
      {m.chosen.map(r=>{const state=outcome(r),comp=compareCalf(r,peers);return <div key={r.key} className="grid grid-cols-2 items-start gap-2 border-b border-slate-100 px-1 py-2 last:border-0 sm:grid-cols-[1.4fr_1.2fr_1fr_1fr] sm:gap-3">
        <div className="min-w-0"><p className="text-xs font-bold text-emerald-950">{r.linked&&r.number?<Link href={"/troupeau/"+encodeURIComponent(r.number)} className="inline-flex items-center break-words underline">{r.number}{r.name?" · "+r.name:""}<ChevronRight size={13} aria-hidden="true"/></Link>:r.number||r.name||(/^FR\d{10}$/.test(r.key)?r.key:"Produit non identifié")}</p><p className="mt-0.5 text-xs text-slate-600">{r.sex==="M"?"M":r.sex==="F"?"F":"?"} · {dt(r.birth)}{r.father?" · "+r.father:""}</p></div>
        <div><span className={"inline-block rounded-md px-2 py-1 text-[11px] font-bold "+state.c}>{state.t}</span>{r.saleAge!==null&&<p className="mt-0.5 text-xs">{fieldAge(r.saleAge)} · {dt(r.saleDate)}</p>}{r.buyer&&<p className="text-[11px] text-slate-600">{r.buyer}</p>}</div>
        <div>{r.saleWeight!==null?<><b>{fmt(r.saleWeight," kg")} {r.saleNature}</b>{r.pjv!==null&&<p className="text-xs font-semibold text-emerald-800">{fmt(r.pjv," g/j")}</p>}</>:r.currentWeight!==null?<><b>{fmt(r.currentWeight," kg")}</b><p className="text-[11px] text-slate-600">Pesée à {fieldAge(r.currentWeightAge)}</p></>:<span className="text-xs text-slate-500">—</span>}{r.pat210!==null&&<p className="text-[11px] text-slate-600">210 j : {fmt(r.pat210," kg")}{r.patEstimated?" estimé":""}</p>}</div>
        <div>{comp.delta!==null?<><b className={comp.delta>=0?"text-emerald-800":"text-amber-800"}>{pct(comp.delta)}</b><p className="text-[11px] text-slate-600">{comp.n} comparables</p></>:<p className="text-[11px] text-slate-500">—</p>}</div>
      </div>})}
    </section>
    <details className={card}><summary className="cursor-pointer text-xs font-bold text-emerald-950">Références, période et méthode de calcul</summary>
      <p className="mt-2 text-xs text-slate-600">{period === "recent" ? "Produits nés depuis " + dt(new Date(Date.UTC(now.getUTCFullYear()-3,now.getUTCMonth(),now.getUTCDate()))) : m.firstCalving ? "Depuis le premier vêlage enregistré : " + dt(m.firstCalving) : "Historique disponible"}. {m.firstCalving&&"Un premier vêlage enregistré peut ne pas être le premier vêlage de sa vie."}</p>
      {m.firstCalving&&<p className="mt-2 text-xs text-slate-600">Premier vêlage connu : {dt(m.firstCalving)}{m.ageFirst!==null&&m.ageFirst<1461?` · ${fieldAge(m.ageFirst)}`:""}</p>}
      <p className="mt-2 text-xs text-slate-600">Référentiel Bovins Croissance France 2025 : 924 troupeaux Blonde d’Aquitaine. IVV moyen 406 j (388 j quart supérieur), IVV 1er–2e vêlage 423/405 j. Moyenne : 84,3 veaux sevrés pour 100 vaches présentes, 12,2 % de mortalité avant sevrage, 35,6 mois au premier vêlage ; quart supérieur par productivité : 103,3, 9 % et 34,1 mois. Repères collectifs et non seuils de réforme individuels.</p>
      <p className="mt-2 text-xs text-slate-600">PJV = poids vif enregistré à la vente ÷ jours depuis la naissance. Aucune soustraction de poids de naissance supposé. Les poids de carcasse ne servent pas au PJV. Même sexe, même campagne et âge de vente à ±30 jours ; au moins 3 autres veaux par comparaison et 2 produits pour une synthèse. Annualisation sur cohortes âgées d’au moins 15 mois, si issues documentées et au moins un an de présence observée. {m.kgPerYear!==null?`${m.maturedCount} produits, ${Math.round(m.exposure/30.4375)} mois observés. `:""}Les filles gardées restent hors des kilos vendus. Le poids à 210 j est une mesure ou interpolation locale encadrée, non un PAT certifié.</p>
      <p className="mt-2 text-xs text-slate-600">Les produits historiques sans vente ou pesée liée restent visibles mais hors classement. Ni les statuts inconnus ni les génisses conservées ne sont assimilés à des pertes. Pas de note globale ou décision automatique de réforme.</p>
      <a href={referenceUrl} target="_blank" rel="noreferrer" className="mt-2 block text-xs font-bold text-emerald-800 underline">Institut de l’Élevage · référentiel Blonde d’Aquitaine, page 14</a></details>
  </div>;
}
