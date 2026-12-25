/** Une règle de suivi, distincte de l'affectation aux lots. Dates calendaires UTC. */
export type ReproductionEntryAge = 12 | 24;
export function reproductionEntryCutoff(now:Date, months:ReproductionEntryAge=24):Date {
 const year=now.getUTCFullYear(),month=now.getUTCMonth()-months;
 const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 return new Date(Date.UTC(year,month,Math.min(now.getUTCDate(),last),23,59,59,999));
}
export function eligibleForReproduction(a:{sexbov:string;danais:Date;hasReproductionHistory?:boolean;manualEcho?:boolean;referenceDate?:Date|null},months:ReproductionEntryAge=24,now=new Date()):boolean {
 if(a.sexbov!=="F")return false;
 if(a.hasReproductionHistory||a.manualEcho)return true;
 return a.danais.getTime()<=reproductionEntryCutoff(a.referenceDate??now,months).getTime();
}
