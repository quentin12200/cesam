const day = (date: Date) => Math.floor(date.getTime()/86400000);
export function mean(values: number[]) {
  return values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
}
export function ageLabel(days: number | null) {
  if (days == null) return "—";
  const months = Math.floor(Math.round(days)/30.4375);
  const rest = Math.round(days)-Math.round(months*30.4375);
  return months ? months+" mois "+rest+" j" : rest+" j";
}
type Calf = {
  id:string; nutrav:string; sexbov:string; danais:Date; statut:string; batchWeight?:boolean;
  pesees:{date:Date;poids:number}[];
  sortie:null | {date:Date;type:string;categorieSortie:string|null;poidsVif:number|null};
};
export function measure(c:Calf) {
  const s=c.sortie;
  const age=s ? day(s.date)-day(c.danais) : null;
  const sold=!!s && ["ELEVAGE","BOUCHERIE","ENGRAISSEMENT"].includes(s.type)
    && (s.categorieSortie ? s.categorieSortie==="VEAU" : age!==null && age<=456);
  const present=!s && c.statut==="ACTIF";
  if(!sold && !present) return null;
  const last=c.pesees.filter(p=>p.poids>0 && day(p.date)>day(c.danais) && (!s || day(p.date)<=day(s.date)))
    .sort((a,b)=>+b.date-+a.date)[0];
  const saleKg=s && last && day(last.date)===day(s.date) ? last.poids : c.batchWeight ? null : s?.poidsVif;
  const atSale=!!(sold && saleKg && saleKg>0);
  const kg=atSale ? saleKg : last?.poids;
  const days=atSale ? age : last ? day(last.date)-day(c.danais) : null;
  if(!sold && days!==null && days>456) return null;
  return {number:c.nutrav, sex:c.sexbov, sold, atSale, age, days, kg,
    pjv:days && days>0 && kg ? kg*1000/days : null};
}
type Birth = {date:Date;qualificatif:string;sousType:string|null;nombreVeaux:number;jumeaux:boolean;
  veauxDetails:{statut:string}[]};
export function births<T extends Birth>(events:T[]) {
  const list=events.filter(v=>v.qualificatif!=="AVORTEMENT").sort((a,b)=>+a.date-+b.date);
  const intervals=list.slice(1).map((v,i)=>day(v.date)-day(list[i].date)).filter(d=>d>0);
  const born=list.reduce((n,v)=>n+Math.max(v.nombreVeaux,v.jumeaux?2:1,v.veauxDetails.length),0);
  const dead=list.reduce((n,v)=>n+(v.veauxDetails.length ? v.veauxDetails.filter(d=>d.statut==="MORT_NE").length :
    ["MORT_NEE","MORT_NE","MORT_NÉE"].includes(v.qualificatif)?1:0),0);
  const unknown=list.reduce((n,v)=>n+v.veauxDetails.filter(d=>d.statut==="INCONNU").length,0);
  const knownBirths=born-unknown;
  const twins=list.filter(v=>v.jumeaux || v.nombreVeaux===2 || v.veauxDetails.length===2).length;
  const known=list.filter(v=>["NORMAL","DIFFICILE"].includes(v.qualificatif));
  const normal=known.filter(v=>v.qualificatif==="NORMAL").length;
  return {list, born,dead,unknown,knownBirths,alive:knownBirths-dead,twins,intervals,known:known.length,normal,ivv:mean(intervals),
    easy:known.length?normal/known.length:null, loss:knownBirths?dead/knownBirths:null, abortions:events.length-list.length};
}
