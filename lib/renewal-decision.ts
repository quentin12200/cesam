export type OwnPerformance={weight:number|null;ageDays:number|null;gmq:number|null;gmqDays:number|null;weighings:number};
const day=(d:Date)=>Math.floor(+d/86400000);
export function candidateOwnPerformance(birth:Date,weights:{date:Date;poids:number}[],now=new Date()):OwnPerformance{
 const valid=weights.filter(w=>Number.isFinite(w.poids)&&w.poids>0&&day(w.date)>=day(birth)&&day(w.date)<=day(now)).sort((a,b)=>+a.date-+b.date);
 const distinct=[...new Map(valid.map(w=>[day(w.date),w])).values()];
 const first=distinct[0],last=distinct.at(-1),elapsed=first&&last?day(last.date)-day(first.date):0;
 return {weight:last?.poids??null,ageDays:last?day(last.date)-day(birth):null,gmq:first&&last&&elapsed>=30?1000*(last.poids-first.poids)/elapsed:null,gmqDays:elapsed>=30?elapsed:null,weighings:distinct.length};
}