export type FocusVaccin = {type:"historique"|"all"|"jour"|"aujourdhui"|"RAPPEL_RETARD"|"RAPPEL"|"PRETS"|"FIN_PROCHE";vaccin?:string;jour?:number;libelle?:string};
export type ActionFocus = {vaccin:string;rappel:boolean;debut:number;fin:number;lieVelage:boolean;sansDateLimite?:boolean};
export function echeanceDateeVaccin(a:ActionFocus):{jour:number;retard:boolean;libelle:string}|null;
export function correspondFocusVaccin(a:ActionFocus,focus:FocusVaccin):boolean;
export function lienFocusVaccin(focus:FocusVaccin):string;
