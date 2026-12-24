import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { saleWeightQualities } from "@/lib/sale-weight-quality-data";
import { ageLabel, births, mean, measure } from "@/lib/maternal-pjv";

const fmt=(n:number|null,unit:string)=>n==null?"—":Math.round(n).toLocaleString("fr-FR")+unit;
const rate=(n:number,d:number)=>d?n+"/"+d+" · "+fmt(100*n/d," %"):"—";
const panel="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200";
const causes:Record<string,string>={SEULE:"Seule",ASSISTEE:"Assistée",GROS_VEAU:"Gros veau",CESARIENNE:"Césarienne",MAUVAIS_POSITIONNEMENT:"Mauvaise présentation",VACHE_NON_PREPAREE:"Vache non préparée"};

export default async function MaternalPerformance({id}:{id:string}) {
  const calf={id:true,nutrav:true,danais:true,sexbov:true,statut:true,
    pesees:{select:{date:true,poids:true}},
    sortie:{select:{date:true,type:true,categorieSortie:true,poidsVif:true}}} as const;
  const herd=await prisma.animal.findMany({
    where:{sexbov:"F",OR:[{id},{statut:"ACTIF",OR:[{velagesVache:{some:{}}},{veaux:{some:{}}}]}]},
    select:{id:true,veaux:{select:calf},velagesVache:{select:{
      date:true,qualificatif:true,sousType:true,nombreVeaux:true,jumeaux:true,notes:true,
      veau:{select:calf},veauxDetails:{select:{statut:true,animal:{select:calf}}}
    }}}
  });
  const qualities=await saleWeightQualities();
  const mothers=herd.map(m=>{
    const linked=m.velagesVache.flatMap(v=>[v.veau,...v.veauxDetails.map(d=>d.animal)]);
    const unique=new Map([...m.veaux,...linked].filter(c=>c!==null).map(c=>[c.id,c]));
    const calves=[...unique.values()].map(c=>measure({...c,batchWeight:qualities.has(c.id)})).filter(c=>c!==null);
    const sold=calves.filter(c=>c.sold);
    const sales=sold.filter(c=>c.atSale && c.pjv!==null);
    return {id:m.id,calves,sold,sales,...births(m.velagesVache),
      deathsAfterBirth:[...unique.values()].filter(c=>c.sortie?.type==="MORT" && +c.sortie.date>+c.danais).length,
      pjv:mean(sales.map(c=>c.pjv!)),age:mean(sold.flatMap(c=>c.age && c.age>0?[c.age]:[])),
      weight:mean(sales.map(c=>c.kg!))};
  });
  const m=mothers.find(row=>row.id===id);
  if(!m) return null;
  const rows=[
    ["pjv","PJV vendu"," g/j",1],["weight","Poids vif vendu"," kg",1],["age","Âge de vente","",-1],
    ["ivv","IVV"," j",-1],["easy","Vêlages normaux"," %",1],["loss","Mort-nés"," %",-1]
  ] as const;
  const peers=mothers.filter(row=>row!==m).flatMap(row=>row.calves);
  return <div className="space-y-3 text-sm text-slate-800 tabular-nums">
    <section className="rounded-2xl bg-emerald-950 p-4 text-white">
      <h2 className="font-semibold text-emerald-100">Poids des veaux par jour de vie à la vente</h2>
      <div className="my-2 text-3xl font-bold">{m.pjv===null?"À compléter":fmt(m.pjv," g/j")}</div>
      <p>{m.sales.length} sur {m.sold.length} veaux vendus avec poids vif vérifiable</p>
      {m.sales.length<2 && <p className="mt-2 text-amber-200">Recul limité pour classer la croissance.</p>}
    </section>
    <section className={panel}>
      <h2 className="mb-3 text-base font-bold">Par rapport aux autres mères</h2>
      <div className="grid grid-cols-[1.4fr_1fr_1fr_.7fr] gap-1 text-right text-xs text-slate-500"><span/><b>Elle</b><b>Autres</b><b>Rang</b></div>
      {rows.map(([key,label,unit,sign])=>{
        const values=mothers.filter(r=>r!==m).map(r=>r[key]).filter(n=>n!==null);
        const value=m[key], ref=mean(values);
        const show=(n:number|null)=>key==="age"?ageLabel(n):fmt(n===null?null:unit===" %"?100*n:n,unit);
        const rank=value===null || !values.length?null:1+values.filter(v=>sign*(v-value)>0).length;
        return <div key={key} className="grid grid-cols-[1.4fr_1fr_1fr_.7fr] items-center gap-1 border-b border-slate-100 py-3 text-right text-xs sm:text-sm">
          <span className="text-left">{label}</span><strong>{show(value)}</strong><span>{show(ref)}</span>
          <b className={rank && rank<=Math.ceil((values.length+1)/2)?"text-emerald-700":"text-slate-600"}>{rank?rank+"/"+(values.length+1):"—"}</b>
        </div>;
      })}
      <p className="mt-2 text-xs text-slate-500">Moyenne des autres mères actives renseignées. Rang par critère, ex æquo possibles. Âges moyens approximatifs.</p>
    </section>
    <section className={panel}>
      <h2 className="text-base font-bold">{m.list.length} vêlage(s) · {m.born} veau(x) né(s)</h2>
      {([["Normaux",m.normal,m.known],["Difficiles",m.known-m.normal,m.known],["Mort-nés",m.dead,m.knownBirths]] as const).map(([label,n,d])=>
        <p key={label} className="flex justify-between pt-2"><span>{label}</span><b>{rate(n,d)}</b></p>)}
      <p className="flex justify-between pt-2"><span>Nés vivants renseignés</span><b>{m.alive}</b></p>
      <p className="flex justify-between pt-2"><span>Morts après la naissance</span><b>{m.deathsAfterBirth}</b></p>
      <p className="flex justify-between pt-2"><span>Vêlages gémellaires</span><b>{m.twins}</b></p>
      {m.unknown>0 && <p className="flex justify-between pt-2"><span>Statut à la naissance inconnu</span><b>{m.unknown}</b></p>}
      <p className="flex justify-between pt-2"><span>Dernier IVV</span><b>{fmt(m.intervals.at(-1) ?? null," j")}</b></p>
      <p className="flex justify-between pt-2"><span>IVV moyen · {m.intervals.length} intervalle(s)</span><b>{fmt(m.ivv," j")}</b></p>
      {Object.entries(causes).map(([code,label])=>{
        const n=m.list.filter(v=>v.sousType===code).length;
        return n>0 && <p key={code} className="flex justify-between pt-2"><span>{label}</span><b>{rate(n,m.list.length)}</b></p>;
      })}
      {m.abortions>0 && <p>Avortements hors calcul · {m.abortions}</p>}
      <p className="mt-3 text-xs text-slate-500">Difficulté sur les vêlages qualifiés. Précisions sur tous les vêlages. Le taux de mort-nés porte sur les statuts de naissance renseignés.</p>
    </section>
    {m.list.length>0 && <section className={panel}>
      <h2 className="text-base font-bold">Historique des vêlages</h2>
      {(() => {
        const dates = [...m.list].reverse();
        const renderDate = (event: typeof dates[number], index: number) => {
          const earlier = dates[index+1];
          const interval = earlier ? Math.round((+event.date - +earlier.date)/86_400_000) : null;
          return <li key={index} className="border-b border-slate-100 py-2">
            <time dateTime={event.date.toISOString().slice(0,10)}>{event.date.toLocaleDateString("fr-FR",{timeZone:"UTC"})}</time>
            {" · "}{Math.max(event.nombreVeaux,event.jumeaux?2:1,event.veauxDetails.length)} veau(x)
            {interval ? " · IVV " + interval + " j" : ""}
            {event.notes?.startsWith("Historique Synel") && <span className="block text-xs text-slate-600">{event.notes}</span>}
          </li>;
        };
        return <>
          <ul>{dates.slice(0,3).map(renderDate)}</ul>
          {dates.length>3 && <details className="mt-2">
            <summary className="cursor-pointer font-semibold">Voir les {dates.length-3} vêlages précédents</summary>
            <ul>{dates.slice(3).map((event,index)=>renderDate(event,index+3))}</ul>
          </details>}
        </>;
      })()}
    </section>}
    {[true,false].map(sold=><section key={String(sold)} className={panel}>
      <h2 className="text-base font-bold">{sold?"Veaux vendus":"En cours · dernière pesée"}</h2>
      {!m.calves.some(c=>c.sold===sold) && <p className="pt-2 text-slate-500">Aucun veau dans ce groupe.</p>}
      {m.calves.filter(c=>c.sold===sold).map(c=>{
        const comparable=peers.filter(p=>p.sold===sold && p.atSale===c.atSale && p.sex===c.sex && p.days && c.days && Math.abs(p.days-c.days)<=30 && p.pjv!==null);
        const ref=mean(comparable.map(p=>p.pjv!));
        return <div key={c.number} className="mt-2 border-t border-slate-100 pt-2">
          <div className="flex justify-between"><Link className="font-bold text-emerald-800 underline" href={"/troupeau/"+encodeURIComponent(c.number)}>{c.number} · {c.sex}</Link>
          <b>{fmt(c.pjv," g/j")}</b></div>
          {sold && <p>Vente à {ageLabel(c.age)}</p>}
          {sold && !c.atSale && <p className="text-amber-800">Poids brut non vérifié · hors classement PJV</p>}
          {c.pjv!==null && <p>{c.atSale?"À la vente":"Dernière pesée à "+ageLabel(c.days)} · {fmt(c.kg??null," kg")}</p>}
          {c.pjv!==null && <p className="text-xs text-slate-500">{ref?"Même sexe, âge à ± 30 j · "+fmt(ref," g/j")+" ("+comparable.length+")":"Aucun veau comparable à ± 30 j"}</p>}
        </div>;
      })}
    </section>)}
    <details className={panel}><summary className="cursor-pointer font-semibold">Comment lire ces résultats ?</summary>
      <p className="mt-2">PJV = poids vif en grammes divisé par les jours depuis la naissance. À la vente, seule une pesée du jour ou un poids vif avant abattage est retenu. Le poids du ticket peut inclure une réfaction. Une pesée antérieure reste indicative.</p>
      <p className="mt-2">Les rangs sont bruts, sexes confondus. La comparaison par sexe figure sous chaque veau. Sans catégorie de sortie, les ventes jusqu’à 15 mois sont considérées comme ventes de veaux. IVV dès deux vêlages enregistrés.</p>
    </details>
  </div>;
}
