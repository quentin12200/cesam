import type { ActionAgenda } from "@/lib/vaccine-agenda";
import { DISMISSAL_KEY, lireAnnulations } from "@/lib/vaccine-dismissal";
export type EcheanceVaccinale=Pick<ActionAgenda,"animalId"|"medicamentId"|"protocoleId"|"etapeId"|"dateMin"|"dateMax"|"dateVelageReference">;
export function cleEcheance(a:EcheanceVaccinale){return JSON.stringify([a.animalId,a.medicamentId,a.protocoleId,a.etapeId,a.dateMin,a.dateMax,a.dateVelageReference])}
export function lireDecisionsVaccinales():Record<string,string>{return Object.fromEntries([...lireAnnulations(localStorage.getItem(DISMISSAL_KEY))].map(cle=>[cle,"ANNULEE"]))}
export function echeanceVisible(decision:string|undefined,aujourdHui:string){return !decision||(decision!=="ANNULEE"&&decision<=aujourdHui)}
