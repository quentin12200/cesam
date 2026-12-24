import type { SaleWeightQuality } from "./sale-weight-quality.ts";
// Calculs de carrière en lecture seule. Pas de donnée absente assimilée à un zéro.
export type Sale = { date: Date; type: string; categorieSortie: string | null; modeVente: string | null;
  poids: number | null; poidsVif: number | null; poidsVifVente: number | null; poidsCarcasse: number | null; acheteur: string | null; prixDefinitifHT?: number | null; notes?: string | null };
export type Product = { id: string; mereId?: string | null; nunati: string; numeroNational: string | null; nutrav: string; nobovi: string | null; danais: Date; sexbov: string; statut: string;
  categorie: string | null; estGenisse: boolean; sevreFait: boolean; dateSevrage: Date | null; sortie: Sale | null; pesees: {date:Date;poids:number}[] };
type Detail = {id:string; nunati:string|null; nutrav:string|null; nom:string|null; sexe:string|null; statut:string; animal:Product|null};
type Calving = {id:string;date:Date;qualificatif:string;sousType:string|null;nombreVeaux:number;jumeaux:boolean;notes:string|null;pereNom:string|null;veau:Product|null;veauxDetails:Detail[]};
export type Mother = {id:string;nutrav:string;nobovi:string|null;danais:Date;statut:string;notes:string|null;race:string;sortie:{date:Date}|null;veaux:Product[];velagesVache:Calving[]};
export const REFERENCE_BLA_2025 = {herds:924, ivv:406, ivvTop:388, firstSecond:423, firstSecondTop:405,
  multipares:399, multiparesTop:382, firstCalving:35.6, firstCalvingTop:34.1,
  weaned:84.3, weanedTop:103.3, mortality:12.2, mortalityTop:9.0, patMale:303, patFemale:279};
export const day = (date:Date) => Math.floor(date.getTime()/86400000);
export const mean = (v:number[]) => v.length ? v.reduce((a,b)=>a+b,0)/v.length : null;
const realWeight = (n:number|null|undefined):n is number => typeof n==="number"&&Number.isFinite(n)&&n>0;
const national = (s:string|null|undefined) => {const t=s?.replace(/\s/g,"").toUpperCase();return t&&/^FR\d{10}$/.test(t)?t:null;};
const keyOf = (p:Product) => national(p.numeroNational)??national(p.nunati)??"id:"+p.id;
const age = (start:Date,end:Date) => day(end)-day(start);
export const fieldAge = (d:number|null) => {if(d===null||d<0)return null;const m=Math.floor(d/30.4375);return m?m+" mois "+Math.max(0,d-Math.round(m*30.4375))+" j":d+" j";};
const cohort = (d:Date) => d.getUTCFullYear()+(d.getUTCMonth()>=7?1:0);
export type Row = {
  key:string; number:string|null; name:string|null; sex:string|null; birth:Date; linked:boolean; linkedId:string|null; documentedCalving:boolean; father:string|null;
  birthStatus:"living"|"dead"|"unknown"; weaned:boolean; outcome:"sold"|"kept"|"present"|"death"|"other"|"unknown";
  saleAge:number|null; saleDate:Date|null; buyer:string|null; liveSaleKg:number|null; saleWeight:number|null; saleNature:"vif"|"carcasse"|null; saleBasis:"payable"|"recorded"|null; weightQuality:SaleWeightQuality|null; amountHT:number|null; pjv:number|null;
  currentWeight:number|null; currentWeightAge:number|null; pat210:number|null; patEstimated:boolean; deathAfterBirth:boolean; deathBeforeWeaning:boolean; contradictory:boolean;
};
export function saleData(p:Product|null, weightQuality?:SaleWeightQuality) {
  const s=p?.sortie;
  const saleAge=s&&p?age(p.danais,s.date):null;
  const sold=!!(s&&saleAge!==null&&saleAge>=0&&["ELEVAGE","BOUCHERIE"].includes(s.type)&&(s.categorieSortie?s.categorieSortie==="VEAU":saleAge<=456));
  if(!sold||!s)return {sold:false,saleAge:null,saleDate:null,buyer:null,liveSaleKg:null,saleWeight:null,saleNature:null,saleBasis:null,weightQuality:null,amountHT:null,pjv:null};
  // Le poids final enregistré prime sur la pesée. Ne jamais substituer du poids carcasse au vif.
  const vif=realWeight(s.poidsVifVente)?s.poidsVifVente:s.type==="ELEVAGE"&&s.modeVente!=="CARCASSE"&&realWeight(s.poids)?s.poids:s.modeVente==="VIF"&&realWeight(s.poidsVif)?s.poidsVif:null;
  const carc=realWeight(s.poidsCarcasse)?s.poidsCarcasse:s.type==="BOUCHERIE"&&s.modeVente!=="VIF"&&realWeight(s.poids)?s.poids:null;
  const saleNature=s.modeVente==="CARCASSE"||(s.modeVente!=="VIF"&&s.type==="BOUCHERIE"&&carc!==null)?"carcasse" as const:"vif" as const;
  const saleWeight=saleNature==="carcasse"?carc:vif;
  const liveSaleKg=saleNature==="vif"?saleWeight:null;
  const saleBasis=saleWeight===null?null:s.notes?.includes("Poids payable après réfaction")?"payable" as const:"recorded" as const;
  const amountHT=realWeight(s.prixDefinitifHT)?s.prixDefinitifHT:null;
  return {sold:true,saleAge,saleDate:s.date,buyer:s.acheteur?.trim()||null,liveSaleKg,saleWeight,saleNature:saleWeight===null?null:saleNature,saleBasis,weightQuality:weightQuality??null,amountHT,pjv:!weightQuality&&liveSaleKg!==null&&saleAge!==null&&saleAge>0?1000*liveSaleKg/saleAge:null};
}
export function localPat210(p:Product|null){
  if(!p)return {pat210:null,patEstimated:false};
  const pes=p.pesees.filter(w=>realWeight(w.poids)&&(!p.sortie||day(w.date)<=day(p.sortie.date))).map(w=>({a:age(p.danais,w.date),kg:w.poids})).sort((a,b)=>a.a-b.a);
  const exact=pes.find(w=>w.a===210);
  if(exact)return {pat210:exact.kg,patEstimated:false};
  const before=pes.filter(w=>w.a>=150&&w.a<210).at(-1),after=pes.find(w=>w.a>210&&w.a<=270);
  if(!before||!after||after.a-before.a>90)return {pat210:null,patEstimated:false};
  // Estimation locale par interpolation uniquement, pas un PAT certifié Bovins Croissance.
  return {pat210:before.kg+(after.kg-before.kg)*(210-before.a)/(after.a-before.a),patEstimated:true};
}
function rowFor(key:string,p:Product|null,d:Detail|null,v:Calving|null,fallbackBirth:Date,asOf:Date,motherId:string,ambiguousProducts:ReadonlySet<string>,weightQualities:ReadonlyMap<string,SaleWeightQuality>):Row{
  const birth=p?.danais??fallbackBirth,sex=p?.sexbov??d?.sexe??null;
  const sale=saleData(p?.sortie&&day(p.sortie.date)>day(asOf)?{...p,sortie:null}:p,p?weightQualities.get(p.id):undefined);
  const last=p?.pesees.filter(w=>realWeight(w.poids)&&day(w.date)>=day(birth)&&day(w.date)<=day(asOf)&&(!p.sortie||day(w.date)<=day(p.sortie.date))).sort((a,b)=>+b.date-+a.date)[0];
  const mortality=p?.sortie?.type==="MORT"?p.sortie.date:null;
  const weaned=!!(p&&(p.sevreFait||(p.dateSevrage&&day(p.dateSevrage)>=day(birth)&&day(p.dateSevrage)<=day(asOf))));
  const laterEvidence=!!(sale.sold||weaned||last&&day(last.date)>day(birth)||mortality&&day(mortality)>day(birth)||p?.statut==="ACTIF");
  const explicitDead=d?.statut==="MORT_NE"||(!d&&v?.nombreVeaux===1&&!v.jumeaux&&["MORT_NE","MORT_NEE","MORT_NÉE"].includes(v.qualificatif));
  const wrongMother=!!(p&&(p.mereId&&p.mereId!==motherId||ambiguousProducts.has(p.id)));
  const contradictory=wrongMother||!!(explicitDead&&laterEvidence);
  const birthStatus=contradictory?"unknown":explicitDead?"dead":d?.statut==="VIVANT"||laterEvidence?"living":"unknown";
  const retained=!!(p&&sex==="F"&&p.statut==="ACTIF"&&(p.estGenisse||["PRESELECTION_GENISSE","GENISSE_VALIDEE","PETITE_GENISSE","MOYENNE_GENISSE","GRANDE_GENISSE","VACHE"].includes(p.categorie??"")));
  const outcome:Row["outcome"]=contradictory?"unknown":birthStatus==="dead"||mortality?"death":sale.sold?"sold":retained?"kept":p?.statut==="ACTIF"?"present":p?.sortie?"other":"unknown";
  const deathAfterBirth=!!(mortality&&day(mortality)>day(birth));
  const deathBeforeWeaning=!!(deathAfterBirth&&mortality&&p?.dateSevrage&&day(mortality)<day(p.dateSevrage));
  return {key,number:p?.nutrav??d?.nutrav??null,name:p?.nobovi??d?.nom??null,sex,birth,linked:!!p,linkedId:p?.id??null,documentedCalving:!!v,father:v?.pereNom??null,
    birthStatus,weaned:contradictory?false:weaned,outcome,saleAge:sale.saleAge,saleDate:sale.saleDate,buyer:sale.buyer,liveSaleKg:sale.liveSaleKg,saleWeight:sale.saleWeight,saleNature:sale.saleNature,saleBasis:sale.saleBasis,weightQuality:sale.weightQuality,amountHT:sale.amountHT,pjv:sale.pjv,
    currentWeight:last?.poids??null,currentWeightAge:last?age(birth,last.date):null,...localPat210(p),deathAfterBirth:contradictory?false:deathAfterBirth,deathBeforeWeaning:contradictory?false:deathBeforeWeaning,contradictory};
}
function documentedEnd(m:Mother,now:Date){
  if(m.sortie?.date)return new Date(Math.min(+now,+m.sortie.date));
  if(m.statut==="ACTIF")return now;
  const iso=m.notes?.match(/(?:^|\n)Archive Synel · date de sortie déclarée : (\d{4}-\d{2}-\d{2}) · lot [a-f0-9]{16}(?:$|\n)/)?.[1];
  if(!iso)return null;
  const d=new Date(iso+"T12:00:00Z");
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===iso&&+d>=+m.danais?new Date(Math.min(+d,+now)):null;
}
export function ambiguousMaternalLinks(mothers:Mother[]){
  const owners=new Map<string,Set<string>>();
  for(const mother of mothers){
    const products=[...mother.veaux,...mother.velagesVache.flatMap(v=>[v.veau,...v.veauxDetails.map(d=>d.animal)])].filter((p):p is Product=>p!==null);
    for(const p of products){if(p.mereId)continue;const ids=owners.get(p.id)??new Set<string>();ids.add(mother.id);owners.set(p.id,ids);}
  }
  return new Set([...owners].filter(([,ids])=>ids.size>1).map(([id])=>id));
}
export function career(m:Mother,now:Date,period:"career"|"recent"="career",ambiguousProducts:ReadonlySet<string>=new Set(),weightQualities:ReadonlyMap<string,SaleWeightQuality>=new Map()){
  const end=documentedEnd(m,now);
  const recent=new Date(now);recent.setUTCFullYear(recent.getUTCFullYear()-3);
  const start=period==="recent"?recent:null;
  const valid=m.velagesVache.filter(v=>day(v.date)<=day(now)&&day(v.date)>=day(m.danais)&&(!end||day(v.date)<=day(end)));
  const allBirths=valid.filter(v=>v.qualificatif!=="AVORTEMENT").sort((a,b)=>+a.date-+b.date||a.id.localeCompare(b.id));
  const dates=[...new Map(allBirths.map(v=>[day(v.date),v.date])).values()];
  const products=new Map(m.veaux.map(p=>[keyOf(p),p]));
  const rows=new Map<string,Row>(); let duplicate=0;
  const add=(key:string,p:Product|null,d:Detail|null,v:Calving|null,b:Date)=>{
    if(rows.has(key)){duplicate++;return;}
    rows.set(key,rowFor(key,p,d,v,b,now,m.id,ambiguousProducts,weightQualities));
  };
  for (const v of allBirths){
    const used=new Set<string>();
    for(const d of v.veauxDetails){
      const k=national(d.nunati),p=d.animal??(k?products.get(k)??null:null);
      const key=p?keyOf(p):k??"detail:"+d.id; if(used.has(key)){duplicate++;continue;} used.add(key);
      add(key,p,d,v,v.date);
    }
    if(v.veau){
      const key=keyOf(v.veau);
      if(!used.has(key)){used.add(key);add(key,v.veau,null,v,v.date);}
    }
    const expected=Math.max(v.nombreVeaux,v.jumeaux?2:1,used.size);
    for(let i=used.size;i<expected;i++)add("nonlie:"+v.id+":"+i,null,null,v,v.date);
  }
  for(const p of m.veaux){const k=keyOf(p);if(!rows.has(k)&&day(p.danais)<=day(now))add(k,p,null,null,p.danais);}
  const chosen=[...rows.values()].filter(r=>!start||day(r.birth)>=day(start)).sort((a,b)=>+b.birth-+a.birth||a.key.localeCompare(b.key));
  const calvings=dates.filter(d=>!start||day(d)>=day(start));
  const allIntervals=dates.slice(1).map((d,i)=>({date:d,days:age(dates[i],d),rank:i+2})).filter(x=>x.days>0);
  const intervals=allIntervals.filter(x=>!start||day(x.date)>=day(start));
  const known=new Map<number,Set<string>>();
  for (const v of allBirths.filter(v=>!start||day(v.date)>=day(start))){
    const d=day(v.date); const q=known.get(d)??new Set<string>();if(["NORMAL","DIFFICILE"].includes(v.qualificatif))q.add(v.qualificatif); known.set(d,q);
  }
  const knownDifficult=[...known.values()].filter(x=>x.size===1);
  const difficult=knownDifficult.filter(x=>x.has("DIFFICILE")).length;
  const sold=chosen.filter(x=>x.outcome==="sold"), measured=sold.filter(x=>x.liveSaleKg!==null&&x.pjv!==null);
  const lot=sold.filter(x=>x.weightQuality!==null);
  const payable=measured.filter(x=>x.saleBasis==="payable"), recorded=measured.filter(x=>x.saleBasis==="recorded");
  const priced=sold.filter(x=>x.amountHT!==null);
  const revenueHT=priced.length?priced.reduce((total,x)=>total+Math.round(x.amountHT!*100),0)/100:null;
  const kept=chosen.filter(x=>x.outcome==="kept").length;
  const bornKnown=chosen.filter(x=>x.birthStatus!=="unknown").length;
  const ageFirst=dates[0]?age(m.danais,dates[0]):null;
  // Annualisation de cohortes suffisamment âgées (15 mois) uniquement, avec issues documentées.
  const maturity=new Date(now.getTime()-456*86400000);
  const cohortEnd=end?new Date(Math.min(+end,+maturity)):null;
  const observedStart=dates[0]?new Date(Math.max(+dates[0],start?+start:+dates[0])):null;
  const matured=chosen.filter(x=>cohortEnd&&observedStart&&day(x.birth)>=day(observedStart)&&day(x.birth)<=day(cohortEnd));
  const exposure=cohortEnd&&observedStart?age(observedStart,cohortEnd):0;
  const complete=matured.length>0&&matured.every(x=>x.documentedCalving&&!x.contradictory&&(x.outcome==="sold"?x.liveSaleKg!==null&&x.pjv!==null:["kept","death","other"].includes(x.outcome)))&&duplicate===0;
  const kgPerYearBasis=new Set(matured.filter(x=>x.outcome==="sold").map(x=>x.saleBasis));
  const kgPerYear=complete&&exposure>=365&&kgPerYearBasis.size===1&&kgPerYearBasis.has("payable")?matured.reduce((sum,x)=>sum+(x.outcome==="sold"?x.liveSaleKg??0:0),0)*365.25/exposure:null;
  const patMale=chosen.filter(r=>!r.contradictory&&r.sex==="M"&&r.pat210!==null).map(r=>r.pat210!);
  const patFemale=chosen.filter(r=>!r.contradictory&&r.sex==="F"&&r.pat210!==null).map(r=>r.pat210!);
  return {m,chosen,calvings,intervals,firstCalving:dates[0]??null,ageFirst,ivv:mean(intervals.map(x=>x.days)),lastIvv:intervals.at(-1)?.days??null,recentIntervals:intervals.slice(-3),
    knownDifficult:knownDifficult.length,difficult,bornKnown,living:chosen.filter(x=>x.birthStatus==="living").length,deadAtBirth:chosen.filter(x=>x.birthStatus==="dead").length,
    unknownBirth:chosen.length-bornKnown, weaned:chosen.filter(x=>x.weaned).length, deathsAfter:chosen.filter(x=>x.deathAfterBirth).length, deathsBeforeWeaning:chosen.filter(x=>x.deathBeforeWeaning).length,
    missingCalving:chosen.filter(x=>!x.documentedCalving).length,duplicate,sold,measured,lot,payable,recorded,priced,revenueHT,kept,other:chosen.filter(x=>x.outcome==="other").length,pjv:mean(measured.map(x=>x.pjv!)),avgWeight:mean(measured.map(x=>x.liveSaleKg!)),
    avgSaleAge:mean(sold.flatMap(x=>x.saleAge!==null?[x.saleAge]:[])),kgKnown:measured.length?measured.reduce((n,x)=>n+x.liveSaleKg!,0):null,kgPerYear,kgPerYearBasis:kgPerYearBasis.size===1?[...kgPerYearBasis][0]:null,cohortEnd,exposure,maturedCount:matured.length,complete,patMale,patFemale,abortions:valid.filter(v=>v.qualificatif==="AVORTEMENT"&&(!start||day(v.date)>=day(start))).length};
}
export function compareCalf(row:Row,peers:Row[]){
  if(row.outcome!=="sold"||row.contradictory||row.pjv===null||row.saleAge===null||row.saleBasis!=="payable"||!["M","F"].includes(row.sex??""))return {n:0,ref:null,delta:null};
  const candidates=peers.filter(p=>p.outcome==="sold"&&p.pjv!==null&&p.sex===row.sex&&p.saleBasis===row.saleBasis&&p.saleAge!==null&&Math.abs(p.saleAge-row.saleAge!)<=30&&cohort(p.birth)===cohort(row.birth));
  const ref=candidates.length>=3?mean(candidates.map(x=>x.pjv!)):null;
  return {n:candidates.length,ref,delta:ref&&ref>0?(row.pjv/ref-1)*100:null};
}
