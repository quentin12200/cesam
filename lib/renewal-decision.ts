export type OwnPerformance={weight:number|null;ageDays:number|null;gmq:number|null;gmqDays:number|null;weighings:number};
const day=(d:Date)=>Math.floor(+d/86400000);
export function candidateOwnPerformance(birth:Date,weights:{date:Date;poids:number}[],now=new Date()):OwnPerformance{
 const valid=weights.filter(w=>Number.isFinite(w.poids)&&w.poids>0&&day(w.date)>=day(birth)&&day(w.date)<=day(now)).sort((a,b)=>+a.date-+b.date);
 const distinct=[...new Map(valid.map(w=>[day(w.date),w])).values()];
 const first=distinct[0],last=distinct.at(-1),elapsed=first&&last?day(last.date)-day(first.date):0;
 return {weight:last?.poids??null,ageDays:last?day(last.date)-day(birth):null,gmq:first&&last&&elapsed>=30?1000*(last.poids-first.poids)/elapsed:null,gmqDays:elapsed>=30?elapsed:null,weighings:distinct.length};
}
export type RenewalEvidence={ivv:number|null;ivvCount:number;knownBirths:number;loss:number;knownDifficult:number;difficult:number;growth:number|null;growthCount:number;uncertainLinks:number};
export function renewalAdvice(m:RenewalEvidence|null|undefined,conflict=false){
 const strengths:string[]=[],warnings:string[]=[],missing:string[]=[];
 if(conflict||!m){return {level:"insufficient" as const,strengths,warnings,missing:[conflict?"Lien mère à vérifier":"Pas de bilan maternel"]};}
 if(m.ivv!==null&&m.ivvCount>=2){if(m.ivv<=388)strengths.push("IVV mère régulier · "+Math.round(m.ivv)+" j");else if(m.ivv>406)warnings.push("IVV mère élevé · "+Math.round(m.ivv)+" j");}else missing.push("IVV maternel : peu de recul");
 if(m.growth!==null&&m.growthCount>=2){if(m.growth>=5)strengths.push("Veaux au-dessus des comparables · +"+Math.round(m.growth)+" %");else if(m.growth<-5)warnings.push("Veaux sous les comparables · "+Math.round(m.growth)+" %");}else missing.push("Performances comparables insuffisantes");
 if(m.loss>0)warnings.push(m.loss+" perte(s) connue(s)");else if(m.knownBirths>=3&&m.uncertainLinks===0)strengths.push("Aucune perte connue · "+m.knownBirths+" naissances renseignées");
 if(m.difficult>0)warnings.push(m.difficult+" vêlage(s) difficile(s)");else if(m.knownDifficult>=3)strengths.push("Aucun vêlage difficile · "+m.knownDifficult+" renseignés");
 if(m.uncertainLinks>0)missing.push("Liens veaux à vérifier");
 const substantial=m.ivv!==null&&m.ivvCount>=2&&m.ivv<=388||m.growth!==null&&m.growthCount>=2&&m.growth>=5;
 const level=warnings.length?"review":strengths.length>=2&&substantial&&m.uncertainLinks===0?"priority":strengths.length?"positive":"insufficient";
 return {level:level as "review"|"priority"|"positive"|"insufficient",strengths,warnings,missing};
}

export function preselectionTarget(input:{sexbov:string;statut:string;effectiveCategory:string;hasCalving:boolean},action:unknown){
 if(input.sexbov!=="F"||input.statut!=="ACTIF"||input.hasCalving)return null;
 if(action==="preselectionner"&&input.effectiveCategory==="VELLE")return "PRESELECTION_GENISSE" as const;
 if(action==="retirer"&&input.effectiveCategory==="PRESELECTION_GENISSE")return "VELLE" as const;
 return null;
}

// Concorder la mère biologique par identifiant interne, y compris les détails de jumeaux.
export function renewalMotherLink(directId:string|null|undefined,birthMotherIds:readonly (string|null|undefined)[]){
 const ids=new Set([directId,...birthMotherIds].filter((id):id is string=>!!id));
 return {id:ids.size===1?[...ids][0]:null,conflict:ids.size>1};
}
export function isRenewalCandidate(input:{sexbov:string;statut:string;effectiveCategory:string;hasCalving:boolean}){
 return input.sexbov==="F"&&input.statut==="ACTIF"&&!input.hasCalving&&["VELLE","PRESELECTION_GENISSE","PETITE_GENISSE","MOYENNE_GENISSE","GRANDE_GENISSE"].includes(input.effectiveCategory);
}
