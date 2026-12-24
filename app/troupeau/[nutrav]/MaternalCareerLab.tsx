import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Activity, ArrowUpRight, BadgeCheck, CalendarDays, ChevronRight, CircleAlert, HeartPulse, Scale, TrendingUp } from "lucide-react";
import { career, compareCalf, day, fieldAge, mean, REFERENCE_BLA_2025, type Row } from "@/lib/maternal-career-lab";

const fmt=(n:number|null|undefined,unit="")=>n==null?"—":Math.round(n).toLocaleString("fr-FR")+unit;
const dt=(d:Date|null)=>d?d.toLocaleDateString("fr-FR",{timeZone:"UTC"}):"—";
const pct=(n:number|null)=>n==null?"—":(n>=0?"+":"")+Math.round(n)+" %";
const card="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-emerald-950/10 sm:p-5";
const referenceUrl="https://idele.fr/?cHash=42c640722f2cf43b4bc445ee5589b080&eID=cmis_download&oID=workspace%3A%2F%2FSpacesStore%2F36fb8377-23e7-4b4b-9233-360b030d1f50#page=14";

function Stat({label,value,detail}:{label:string;value:string;detail?:string}){
  return <div className="min-w-0 rounded-xl bg-[#f2f5ef] px-3 py-3">
    <p className="text-xs font-semibold text-slate-600">{label}</p><p className="mt-1 break-words text-xl font-black tracking-tight tabular-nums text-emerald-950 sm:text-2xl">{value}</p>
    {detail&&<p className="mt-1 text-[11px] leading-snug text-slate-600">{detail}</p>}
  </div>;
}
function Proof({label,children}:{label:string;children:React.ReactNode}){
  return <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 last:border-0"><span className="text-slate-600">{label}</span><strong className="text-right text-emerald-950">{children}</strong></div>;
}
function SectionTitle({num,title,subtitle,icon:Icon}:{num:string;title:string;subtitle:string;icon:typeof Activity}){
  return <div className="mb-3 flex items-start gap-2.5"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-950 text-white"><Icon size={20} aria-hidden="true"/></span><div><p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">{num}</p><h2 className="text-lg font-extrabold text-emerald-950">{title}</h2><p className="text-xs text-slate-600">{subtitle}</p></div></div>;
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
  if(m.intervals.length>=2&&m.ivv!==null&&m.ivv<=388)positives.push("IVV moyen dans le bon repère");
  if(m.lastIvv!==null&&m.lastIvv>406)watch.push("Dernier IVV au-dessus de 406 jours");
  if(m.difficult>0)watch.push(m.difficult+" vêlage(s) difficile(s) documenté(s)");
  if(m.deadAtBirth+m.deathsAfter>0)watch.push((m.deadAtBirth+m.deathsAfter)+" perte(s) enregistrée(s) à examiner");
  if(growth!==null){if(growth>0)positives.push("Veaux au-dessus de leurs comparables");if(growth<-5)watch.push("Croissance à examiner face aux comparables");}
  if(m.intervals.length<2)insufficient.push("Moins de 2 intervalles de vêlage");
  if(comparisons.length<2)insufficient.push("Moins de 2 veaux comparables");
  if(m.unknownBirth>0)insufficient.push(m.unknownBirth+" statut(s) à la naissance inconnu(s)");
  if(m.duplicate>0||m.missingCalving>0||m.chosen.some(r=>r.contradictory))insufficient.push("Liens de naissance à vérifier");
  if(m.sold.length>m.measured.length)insufficient.push("Poids vif de vente manquants");
  const url=(p:"career"|"recent")=>"/troupeau/"+encodeURIComponent(nutrav)+"?onglet=performances&perfPeriode="+p;
  const archive="/troupeau/"+encodeURIComponent(nutrav)+"?onglet=performances&perf=ancienne";
  const fin=mother.sortie?.date??now,debut=mother.sortie?.dateDebutEngr??null;
  const finishing=["ENGRAISSEMENT","A_ENGRAISSER"].includes(mother.categorie??"")||mother.sortie?.type==="BOUCHERIE"||!!debut;
  const measures=debut?mother.pesees.filter(p=>day(p.date)>=day(debut)&&day(p.date)<=day(fin)&&p.poids>0).sort((a,b)=>+a.date-+b.date):[];
  const gain=measures.length>=2&&day(measures.at(-1)!.date)>day(measures[0].date)?Math.round(1000*(measures.at(-1)!.poids-measures[0].poids)/(day(measures.at(-1)!.date)-day(measures[0].date))):null;
  const R=REFERENCE_BLA_2025;
  return <div className="space-y-3 text-sm text-slate-800 tabular-nums" aria-label="Bilan de carrière de la mère">
    <section className="rounded-2xl bg-[#005449] px-4 py-4 text-white shadow-sm sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-[11px] font-bold uppercase tracking-[.17em] text-lime-100">Labo · nouvelle présentation</p><h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Bilan de carrière</h2><p className="mt-1 text-xs text-emerald-100">Régularité · veaux produits · résultats de vente</p><p className="mt-1 text-[11px] text-emerald-100">{period === "recent" ? "Produits nés depuis " + dt(new Date(Date.UTC(now.getUTCFullYear()-3,now.getUTCMonth(),now.getUTCDate()))) : m.firstCalving ? "Depuis le premier vêlage enregistré : " + dt(m.firstCalving) : "Historique disponible"}</p></div>
        <Link href={archive} className="inline-flex items-center gap-1 rounded-full border border-white/40 px-3 py-2 text-xs font-semibold hover:bg-white/10">Ancienne vue <ChevronRight size={14}/></Link>
      </div>
      <div className="mt-4 flex max-w-sm gap-1 rounded-xl bg-black/20 p-1" role="group" aria-label="Période d’analyse">
        {([["career","Carrière"],["recent","3 dernières années"]] as const).map(([p,label])=><Link aria-current={period===p?"page":undefined} key={p} href={url(p)} className={"flex min-h-10 flex-1 items-center justify-center rounded-lg px-2 text-center text-xs font-bold "+(period===p?"bg-white text-emerald-950":"text-white hover:bg-white/10")}>{label}</Link>)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["IVV moyen",fmt(m.ivv," j"),m.intervals.length+" intervalle(s)"],["Produits nés",fmt(m.chosen.length),m.weaned+" sevré(s) renseigné(s)"],["Kilos vendus",fmt(m.kgKnown," kg vif"),m.measured.length+"/"+m.sold.length+" ventes pesées"],["Écart à ses comparables",pct(growth),comparisons.length+" veau(x) comparable(s)"]].map(([l,v,d])=>
          <div key={l} className="min-w-0 rounded-xl bg-white/10 p-2.5"><p className="text-[11px] font-medium text-emerald-100">{l}</p><p className="mt-1 text-2xl font-black leading-tight">{v}</p><p className="mt-1 text-[10px] leading-snug text-emerald-100">{d}</p></div>)}
      </div>
    </section>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950"><BadgeCheck size={21} className="text-emerald-700"/>En un coup d’œil</h2><span className="rounded-full bg-stone-100 px-2 py-1 text-[11px] font-semibold text-stone-700">Aide à la décision</span></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border-l-4 border-emerald-600 bg-emerald-50 p-3"><h3 className="mb-1 font-bold text-emerald-950">Points forts</h3>{positives.length?positives.map(x=><p key={x} className="text-xs py-0.5">{x}</p>):<p className="text-xs text-slate-600">Pas de point fort établi avec suffisamment de recul.</p>}</div>
        <div className="rounded-xl border-l-4 border-amber-600 bg-amber-50 p-3"><h3 className="mb-1 font-bold text-amber-950">À examiner</h3>{watch.length?watch.map(x=><p key={x} className="text-xs py-0.5">{x}</p>):<p className="text-xs text-slate-600">Aucun signal défavorable dans les critères renseignés.</p>}</div>
        <div className="rounded-xl border-l-4 border-slate-400 bg-slate-50 p-3"><h3 className="mb-1 font-bold text-slate-800">Données à compléter</h3>{insufficient.length?insufficient.map(x=><p key={x} className="text-xs py-0.5">{x}</p>):<p className="text-xs text-slate-600">Indicateurs disponibles. Vérifier l’historique avant décision.</p>}</div>
      </div>
      <p className="mt-2 text-xs text-slate-500">Aucune note globale ni décision automatique de réforme.</p>
    </section>
    <div className="grid gap-3 lg:grid-cols-2">
      <section className={card}>
        <SectionTitle num="01 · Reproduction" title="Est-elle régulière ?" subtitle="Fréquence des vêlages, conditions et veaux produits" icon={CalendarDays}/>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="IVV moyen" value={fmt(m.ivv," j")} detail={m.intervals.length+" intervalles observés"}/>
          <Stat label="Dernier IVV" value={fmt(m.lastIvv," j")} detail={m.recentIntervals.at(-1)?dt(m.recentIntervals.at(-1)!.date):"Pas d'intervalle"}/>
          <Stat label="1er vêlage enregistré" value={fieldAge(m.ageFirst)??"—"} detail={m.firstCalving?dt(m.firstCalving):"Historique à compléter"}/>
          <Stat label="Vêlages renseignés" value={fmt(m.calvings.length)} detail={m.difficult+"/"+m.knownDifficult+" difficiles (qualifiés)"}/>
        </div>
        {m.recentIntervals.length>0&&<div className="mt-3 rounded-xl border border-slate-200 p-3"><h3 className="text-xs font-bold text-emerald-950">Évolution des 3 derniers IVV</h3><div className="mt-2 flex gap-2">{m.recentIntervals.map(x=><div key={+x.date} className="flex min-w-0 flex-1 flex-col items-center rounded-lg bg-stone-100 px-1 py-2"><span className="text-[11px] text-slate-600">{dt(x.date).slice(3)}</span><strong className="text-lg text-slate-900">{x.days}<small className="text-xs"> j</small></strong></div>)}</div></div>}
        <div className="mt-3 border-t border-slate-100 pt-2"><h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-emerald-800">Repères IVV</h3>
          <Proof label="Autres mères actives du troupeau">{meanIvvPeers!==null?fmt(meanIvvPeers," j")+" · "+peerIvv.length+" mères":"Recul insuffisant"}</Proof>
          <Proof label="France · moyenne / quart supérieur 2025">{R.ivv} / {R.ivvTop} j</Proof>
          {m.intervals.some(x=>x.rank===2)&&<Proof label="France · IVV 1er–2e vêlage">{R.firstSecond} / {R.firstSecondTop} j</Proof>}
          <p className="mt-1 text-[11px] text-slate-500">Repères de troupeaux, pas seuils de réforme individuels.</p>
        </div>
        <div className="mt-3 rounded-xl bg-[#f2f5ef] p-3">
          <h3 className="mb-1 font-bold text-emerald-950">Survie et conditions de vêlage</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <span>Nés vivants connus <b className="block text-lg">{m.living}</b></span><span>Mort-nés connus <b className="block text-lg">{m.deadAtBirth}</b></span>
            <span>Décès après naissance <b className="block text-lg">{m.deathsAfter}</b></span><span>Sevrés renseignés <b className="block text-lg">{m.weaned}</b></span>
          </div>
          {m.unknownBirth>0&&<p className="mt-2 text-xs text-amber-900">{m.unknownBirth} produit(s) avec statut de naissance inconnu. Ils ne sont pas assimilés à des pertes.</p>}
          {m.calvings.length>m.knownDifficult&&<p className="mt-1 text-xs text-slate-600">{m.calvings.length-m.knownDifficult} conditions de vêlage non renseignées.</p>}
          {m.abortions>0&&<p className="mt-1 text-xs text-slate-600">{m.abortions} avortement(s), hors IVV.</p>}
        </div>
      </section>
      <section className={card}>
        <SectionTitle num="02 · Production" title="Que produisent ses veaux ?" subtitle="Poids de vente réels, croissance et renouvellement" icon={Scale}/>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Kilos vifs vendus connus" value={fmt(m.kgKnown," kg")} detail={m.measured.length+" poids sur "+m.sold.length+" ventes"}/>
          <Stat label="Poids moyen de vente" value={fmt(m.avgWeight," kg")} detail="Poids vif enregistré"/>
          <Stat label="Âge moyen de vente" value={fieldAge(m.avgSaleAge)??"—"} detail={m.sold.length+" veau(x) vendu(s)"}/>
          <Stat label="Poids / jour de vie à la vente" value={fmt(m.pjv," g/j")} detail="Descriptif, sexes confondus"/>
        </div>
        <div className="mt-3 rounded-xl border border-emerald-950/10 p-3"><h3 className="font-bold text-emerald-950">Croissance face aux comparables</h3><div className="mt-2 flex flex-wrap items-center gap-2"><strong className="text-2xl text-emerald-950">{pct(growth)}</strong><span className="text-xs text-slate-600">{comparisons.length}/{m.measured.length} veaux vendus comparables</span></div><p className="mt-1 text-xs text-slate-600">Même sexe, même campagne de naissance, âge de vente à ±30 jours. Au moins 3 autres veaux par comparaison ; 2 produits pour une synthèse.</p></div>
        <div className="mt-3 rounded-xl bg-[#edf4ee] p-3"><h3 className="font-bold text-emerald-950">Kilos de veaux vendus par année productive observée</h3><p className="mt-1 text-2xl font-black text-emerald-950">{fmt(m.kgPerYear," kg/an")}</p>{m.kgPerYear===null?<p className="mt-1 text-xs text-slate-600">Recul ou données de sortie insuffisants pour annualiser honnêtement.</p>:<p className="mt-1 text-xs text-slate-600">{m.maturedCount} produits des cohortes closes, {Math.round(m.exposure/30.4375)} mois de présence depuis le premier vêlage enregistré. Les filles gardées ne sont pas comptées en kilos vendus.</p>}</div>
        <div className="mt-3 grid grid-cols-2 gap-2"><Stat label="Filles gardées" value={fmt(m.kept)} detail="Renouvellement identifié"/><Stat label="Autres sorties" value={fmt(m.other)} detail="Hors vente de veaux"/></div>
        {(m.patMale.length>0||m.patFemale.length>0)&&<div className="mt-3 border-t border-slate-100 pt-2"><h3 className="font-bold text-emerald-950">Poids à 210 jours, si mesurable</h3>
          {m.patMale.length>0&&<Proof label="Mâles · repère France 303 kg">{fmt(mean(m.patMale)," kg")} · {m.patMale.length}</Proof>}
          {m.patFemale.length>0&&<Proof label="Femelles · repère France 279 kg">{fmt(mean(m.patFemale)," kg")} · {m.patFemale.length}</Proof>}
          <p className="mt-1 text-[11px] text-slate-500">Pesée à 210 j ou interpolation locale encadrée. Ce n’est pas un PAT officiel certifié.</p></div>}
      </section>
    </div>
    <section className={card}>
      <SectionTitle num="03 · Produits" title="Un veau, une ligne" subtitle="Le détail pour comprendre les résultats de la mère" icon={TrendingUp}/>
      <div className="hidden grid-cols-[1.4fr_1.2fr_1fr_1fr] gap-3 border-b border-slate-200 px-2 pb-2 text-xs font-semibold text-slate-500 sm:grid"><span>Produit · naissance</span><span>Issue · âge de vente</span><span>Poids de vente · PJV</span><span>Vs comparables</span></div>
      {!m.chosen.length&&<p className="p-3 text-slate-600">Aucun produit documenté pour cette période.</p>}
      {m.chosen.map(r=>{const state=outcome(r),comp=compareCalf(r,peers);return <div key={r.key} className="grid grid-cols-2 items-start gap-2 border-b border-slate-100 px-1 py-3 last:border-0 sm:grid-cols-[1.4fr_1.2fr_1fr_1fr] sm:gap-3 sm:px-2">
        <div className="min-w-0"><p className="text-xs font-bold text-emerald-950">{r.linked&&r.number?<Link href={"/troupeau/"+encodeURIComponent(r.number)} className="inline-flex items-center break-words underline">{r.number}{r.name?" · "+r.name:""}<ChevronRight size={13} aria-hidden="true"/></Link>:r.number||r.name||(/^FR\d{10}$/.test(r.key)?r.key:"Produit non identifié")}</p><p className="mt-0.5 text-xs text-slate-600">{r.sex==="M"?"Mâle":r.sex==="F"?"Femelle":"Sexe inconnu"} · {dt(r.birth)}</p>{r.father&&<p className="text-[11px] text-slate-500">Père : {r.father}</p>}</div>
        <div><span className={"inline-block rounded-md px-2 py-1 text-[11px] font-bold "+state.c}>{state.t}</span>{r.saleAge!==null&&<p className="mt-1 text-xs">{fieldAge(r.saleAge)} · {dt(r.saleDate)}</p>}{r.buyer&&<p className="text-[11px] text-slate-600">{r.buyer}</p>}</div>
        <div>{r.saleWeight!==null?<><b>{fmt(r.saleWeight," kg")} {r.saleNature}</b>{r.pjv!==null&&<p className="text-xs font-semibold text-emerald-800">{fmt(r.pjv," g/j")}</p>}</>:r.currentWeight!==null?<><b>{fmt(r.currentWeight," kg")}</b><p className="text-[11px] text-slate-600">Pesée à {fieldAge(r.currentWeightAge)}{r.outcome==="sold"?" · pas un poids vente":""}</p></>:<span className="text-xs text-slate-500">Non renseigné</span>}{r.pat210!==null&&<p className="text-[11px] text-slate-600">210 j : {fmt(r.pat210," kg")}{r.patEstimated?" estimé":""}</p>}</div>
        <div>{comp.delta!==null?<><b className={comp.delta>=0?"text-emerald-800":"text-amber-800"}>{pct(comp.delta)}</b><p className="text-[11px] text-slate-600">{comp.n} comparables</p></>:<p className="text-[11px] text-slate-500">{r.pjv!==null?comp.n+" comparables · recul limité":"—"}</p>}</div>
      </div>})}
      <p className="mt-2 text-xs text-slate-500">Les produits historiques sans vente ou pesée liée restent visibles mais hors classement de croissance. Une fille gardée n’est pas assimilée à un veau perdu.</p>
    </section>
    {finishing&&<section className={card}><SectionTitle num="À part · Engraissement" title="Bilan de la vache elle-même" subtitle="Jamais mélangé aux performances des veaux" icon={Activity}/><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Stat label="Début enregistré" value={debut?dt(debut):"—"}/><Stat label="Durée" value={debut&&day(fin)>=day(debut)?fmt(day(fin)-day(debut)," j"):"—"}/><Stat label="GMQ sur pesées" value={fmt(gain," g/j")} detail={gain!==null?measures.length+" pesées":undefined}/><Stat label="Poids carcasse" value={fmt(mother.sortie?.poidsCarcasse??(mother.sortie?.type==="BOUCHERIE"&&mother.sortie.modeVente!=="VIF"?mother.sortie.poids:null)," kgc")}/></div>{mother.sortie?.prixDefinitifHT!=null&&<p className="mt-2 text-xs">Vente définitive : {mother.sortie.prixDefinitifHT.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})} HT.</p>}</section>}
    <details className={card}><summary className="cursor-pointer font-bold text-emerald-950">Références et fiabilité du bilan</summary><p className="mt-2 text-xs text-slate-600">Référentiel Bovins Croissance France 2025 : 924 troupeaux Blonde d’Aquitaine. Moyenne : 84,3 veaux sevrés pour 100 vaches présentes, 12,2 % de mortalité avant sevrage, 35,6 mois au premier vêlage ; quart supérieur par productivité : 103,3, 9 % et 34,1 mois. Ces repères sont collectifs ; les statuts inconnus empêchent de déduire une mortalité individuelle fiable.</p><p className="mt-2 text-xs text-slate-600">PJV = poids vif enregistré à la vente ÷ jours depuis la naissance. Aucune soustraction de poids de naissance supposé. Les poids de carcasse ne servent pas au PJV. Annualisation sur cohortes âgées d’au moins 15 mois, si issues documentées et au moins un an de présence observée.</p><a href={referenceUrl} target="_blank" rel="noreferrer" className="mt-2 block text-xs font-bold text-emerald-800 underline">Institut de l’Élevage · référentiel Blonde d’Aquitaine, page 14</a></details>
  </div>;
}
