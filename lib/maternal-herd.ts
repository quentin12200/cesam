import { ambiguousMaternalLinks, career, compareCalf, mean, type Mother, type Row } from "./maternal-career.ts";
import type { SaleWeightQuality } from "./sale-weight-quality.ts";

export type HerdScope = "presentes" | "archives" | "toutes";
export type HerdPeriod = "career" | "recent";
export type HerdSort = "ivv" | "croissance" | "kg" | "numero";
export type HerdMaternalRow = {
  id:string; nutrav:string; name:string|null; active:boolean;
  ivv:number|null; ivvCount:number; lastIvv:number|null; calvings:number; living:number|null; births:number; knownBirths:number;
  loss:number; difficult:number; knownDifficult:number; growth:number|null; growthCount:number; pjv:number|null; payableCount:number;
  lotCount:number; kgYear:number|null; revenueHT:number|null; pricedCount:number; soldCount:number; lotPriceCount:number;
  uncertainLinks:number; reasons:string[];
};
// Same calving, sale and quality rules as the individual mother view.
export function herdMaternalRows(mothers:Mother[],now:Date,period:HerdPeriod,qualities:ReadonlyMap<string,SaleWeightQuality>=new Map()):HerdMaternalRow[]{
  const ambiguous=ambiguousMaternalLinks(mothers);
  const stats=mothers.map(m=>career(m,now,period,ambiguous,qualities));
  return stats.map(m=>{
    const others=stats.filter(x=>x.m.id!==m.m.id&&!!m.m.race&&m.m.race!=="INCONNUE"&&x.m.race===m.m.race);
    const ownKeys=new Set(m.chosen.map(r=>r.key));
    const groups=new Map<string,Row[]>();
    for(const row of others.flatMap(x=>x.chosen)){const list=groups.get(row.key)??[];list.push(row);groups.set(row.key,list);}
    const peers=[...groups.values()].filter(g=>g.length===1&&!ownKeys.has(g[0].key)).map(g=>g[0]);
    const comps=m.payable.map(r=>compareCalf(r,peers)).flatMap(c=>c.delta===null?[]:[c.delta]);
    const growth=comps.length>=2?mean(comps):null;
    const reasons:string[]=[];
    if(m.lastIvv!==null&&m.lastIvv>406)reasons.push("Dernier IVV > 406 j");
    if(m.difficult>0)reasons.push(m.difficult+" vêlage(s) difficile(s)");
    if(m.deadAtBirth+m.deathsAfter>0)reasons.push((m.deadAtBirth+m.deathsAfter)+" perte(s) connue(s)");
    if(growth!==null&&growth<-5)reasons.push("PJV sous les comparables");
    const uncertainLinks=m.chosen.filter(r=>r.contradictory).length+m.duplicate;
    return {
      id:m.m.id,nutrav:m.m.nutrav,name:m.m.nobovi,active:m.m.statut==="ACTIF",
      ivv:m.ivv,ivvCount:m.intervals.length,lastIvv:m.lastIvv,calvings:m.calvings.length,living:m.bornKnown?m.living:null,births:m.chosen.length,knownBirths:m.bornKnown,
      loss:m.deadAtBirth+m.deathsAfter,difficult:m.difficult,knownDifficult:m.knownDifficult,growth,growthCount:comps.length,
      pjv:mean(m.payable.flatMap(r=>r.pjv===null?[]:[r.pjv])),payableCount:m.payable.length,lotCount:m.lot.length,kgYear:m.kgPerYear,
      revenueHT:m.revenueHT,pricedCount:m.priced.length,soldCount:m.sold.length,lotPriceCount:m.priced.filter(r=>r.weightQuality).length,
      uncertainLinks,reasons
    };
  });
}
export function rankValue(row:HerdMaternalRow,sort:HerdSort):number|null{
  if(sort==="ivv")return row.ivvCount>=2&&row.ivv!==null?Math.round(row.ivv):null;
  if(sort==="croissance")return row.growth===null?null:Math.round(row.growth);
  if(sort==="kg")return row.kgYear===null?null:Math.round(row.kgYear);
  return null;
}
export function selectHerdRows(rows:HerdMaternalRow[],scope:HerdScope,sort:HerdSort,watchOnly=false){
  const filtered=rows.filter(r=>(scope==="toutes"||r.active===(scope==="presentes"))&&(!watchOnly||r.reasons.length>0));
  return filtered.sort((a,b)=>{
    if(sort!=="numero"){
      const av=rankValue(a,sort),bv=rankValue(b,sort);
      if(av===null&&bv!==null)return 1;
      if(av!==null&&bv===null)return -1;
      if(av!==null&&bv!==null&&av!==bv)return sort==="ivv"?av-bv:bv-av;
    }
    return a.nutrav.localeCompare(b.nutrav,"fr",{numeric:true});
  });
}
export function rankRows(rows:HerdMaternalRow[],sort:HerdSort){
  const valid=rows.filter(r=>rankValue(r,sort)!==null);
  if(sort==="numero"||valid.length<3)return new Map<string,number>();
  const result=new Map<string,number>();
  for(let i=0;i<valid.length;i++){const value=rankValue(valid[i],sort);const earlier=i>0&&value===rankValue(valid[i-1],sort);result.set(valid[i].id,earlier?result.get(valid[i-1].id)!:i+1);}
  return result;
}
