import { createHash } from "node:crypto";
import { trouverAncienneVente, marqueurAncienneVente, type AncienneVente } from "./vente-historique-rapprochement.ts";

export type VenteHistorique = {
  national: string; travail: string; nom: string | null; sexe: "M" | "F";
  naissance: string; sortie: string; dateExcel: string | null; mere: string | null;
  categorie: "veau" | "vache"; poidsPayable: number; montant: number;
  acheteur: string | null; debutEngraissement: string | null; annee: number; ligne: number;
  attendu: "archive" | "nouveau";
};
type AnimalRef = {
  id: string; nunati: string; numeroNational: string | null; nutrav: string;
  sexbov: string; statut: string; danais: Date; mereId: string | null;
};
type SortieRef = {
  id: string; animalId: string; date: Date; type: string; modeVente: string | null;
  poidsVifVente: number | null; poidsCarcasse: number | null; prixDefinitifHT: number | null;
  dateDebutEngr: Date | null; notes: string | null;
};
type DetailsRef = {
  id: string; nunati: string | null; animalId: string | null; sexe: string | null;
  statut: string; velageId: string;
};
type VelageRef = { id: string; vacheId: string; date: Date; veauId: string | null };
export type EtatVentes = { animaux: AnimalRef[]; sorties: SortieRef[]; veauxVelage: DetailsRef[]; velages: VelageRef[]; ventesHistoriques?: AncienneVente[] };
export type ActionVente = { ligne: VenteHistorique; animalId: string; aCreer: boolean; mereId: string | null; detailId: string | null; ancienneVenteId: string | null; ancienAcheteur: string | null; ancienneDate: string | null; categorieHistoriqueCorrigee: boolean };
const iso = (d: Date | null) => d ? d.toISOString().slice(0, 10) : null;
const dateValide = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
export function national(value: unknown): string | null {
  if(typeof value !== "string") return null;
  const m=value.trim().toUpperCase().replace(/\s/g,"").match(/^(?:FR)?(\d{10})$/);
  return m ? "FR"+m[1] : null;
}
function texte(value: unknown,max: number): string | null {
  if(value == null || value === "") return null;
  if(typeof value !== "string" || value.length > max) throw new Error("Texte invalide");
  return value.trim() || null;
}
function num(value:unknown,max:number): number {
  if(typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > max) throw new Error("Poids ou montant invalide");
  return value;
}
export function lireLotVentes(value:unknown): VenteHistorique[] {
  if(!Array.isArray(value) || !value.length || value.length>500) throw new Error("Lot de 1 à 500 ventes attendu.");
  const lignes: VenteHistorique[]=[];
  const ids=new Set<string>(),travaux=new Set<string>();
  for(const raw of value){
    if(!raw || typeof raw!=="object") throw new Error("Ligne invalide");
    const v=raw as Record<string,unknown>,n=national(v.national),mere= v.mere ? national(v.mere) : null;
    if(!n || v.national!==n || typeof v.travail!=="string" || !/^\d{4}$/.test(v.travail) || v.travail==="0000" ||
      ids.has(n)||travaux.has(v.travail)|| (v.mere && !mere) || n===mere ||
      (v.sexe!=="M"&&v.sexe!=="F")||(v.categorie!=="veau"&&v.categorie!=="vache")||
      (v.categorie==="vache"&&v.sexe!=="F")||(v.categorie==="veau"&&!mere)||
      !dateValide(v.naissance)||!dateValide(v.sortie)||v.sortie<=v.naissance||v.sortie>new Date().toISOString().slice(0,10)||
      (v.dateExcel && (!dateValide(v.dateExcel)||v.dateExcel!==v.sortie))||
      (v.debutEngraissement && (!dateValide(v.debutEngraissement)||v.debutEngraissement<v.naissance||v.debutEngraissement>v.sortie||v.categorie!=="vache")) ||
      typeof v.annee!=="number"||v.annee!==Number(v.sortie.slice(0,4))||typeof v.ligne!=="number"||!Number.isInteger(v.ligne)||v.ligne<6||
      (v.attendu!=="archive"&&v.attendu!=="nouveau")||(v.categorie==="veau"&&v.attendu==="archive")) throw new Error("Identité, date ou doublon invalide : "+String(v.national));
    const poidsPayable=num(v.poidsPayable,1800),montant=num(v.montant,30000);
    if(Math.abs(montant*100-Math.round(montant*100))>0.0001)throw new Error("Montant HT non arrondi au centime.");
    ids.add(n);travaux.add(v.travail);
    lignes.push({national:n,travail:v.travail,nom:texte(v.nom,120),sexe:v.sexe,naissance:v.naissance,sortie:v.sortie,
      dateExcel:v.dateExcel?String(v.dateExcel):null,mere,categorie:v.categorie,poidsPayable,montant,
      acheteur:texte(v.acheteur,120),debutEngraissement:v.debutEngraissement?String(v.debutEngraissement):null,
      annee:v.annee,ligne:Number(v.ligne),attendu:v.attendu});
  }
  return lignes.sort((a,b)=>a.national.localeCompare(b.national));
}
function egalSortie(s:SortieRef,v:VenteHistorique) {
  return s.id==="vente-historique-"+v.national && iso(s.date)===v.sortie &&
  s.type===(v.categorie==="veau"?"ELEVAGE":"BOUCHERIE") && s.modeVente===(v.categorie==="veau"?"VIF":"CARCASSE") &&
  (v.categorie==="veau"?s.poidsVifVente:s.poidsCarcasse)===v.poidsPayable &&
  s.prixDefinitifHT===v.montant && iso(s.dateDebutEngr)===v.debutEngraissement && !!s.notes?.includes("Poids payable après réfaction");
}
export function preparerVentes(lignes:VenteHistorique[],etat:EtatVentes) {
  const parNational=new Map<string,AnimalRef[]>(),travaux=new Map<string,AnimalRef>(),animauxIds=new Set<string>();
  for(const a of etat.animaux){
    animauxIds.add(a.id);travaux.set(a.nutrav.padStart(4,"0"),a);
    for(const n of new Set([national(a.nunati),national(a.numeroNational)].filter((x):x is string=>!!x))){
      const l=parNational.get(n)??[];l.push(a);parNational.set(n,l);
    }
  }
  const ventesParAnimal=new Map(etat.sorties.map(s=>[s.animalId,s])),venteIds=new Set(etat.sorties.map(s=>s.id));
  const velages=new Map(etat.velages.map(v=>[v.id,v]));
  const detailsParNational=new Map<string,DetailsRef[]>();
  for(const d of etat.veauxVelage){const n=national(d.nunati);if(n){const l=detailsParNational.get(n)??[];l.push(d);detailsParNational.set(n,l);}}
  const actions:ActionVente[]=[],ecarts:{national:string;travail:string;raison:string}[]=[],dejaPresents:string[]=[];
  for(const v of lignes){
    const refuser=(raison:string)=>ecarts.push({national:v.national,travail:v.travail,raison});
    const identites=parNational.get(v.national)??[];
    if(identites.length>1){refuser("Plusieurs identités nationales");continue;}
    const existant=identites[0],autre=travaux.get(v.travail);
    if(autre&&autre.id!==existant?.id){refuser("Numéro de travail occupé par une autre identité");continue;}
    if(existant && (national(existant.nunati)!==v.national || (existant.numeroNational && national(existant.numeroNational)!==v.national) ||
      existant.nutrav.padStart(4,"0")!==v.travail || existant.sexbov!==v.sexe||iso(existant.danais)!==v.naissance||existant.statut!=="SORTI")){
      refuser("Identité, naissance, sexe ou statut discordant");continue;
    }
    const vente=existant && ventesParAnimal.get(existant.id);
    if(vente){if(egalSortie(vente,v))dejaPresents.push(v.national);else refuser("Sortie déjà présente : ne pas écraser");continue;}
    if((v.attendu==="archive")!==!!existant){refuser("Fiche différente de l’aperçu validé");continue;}
    const animalId=existant?.id??"archive-synel-"+v.national;
    if((!existant&&animauxIds.has(animalId))||venteIds.has("vente-historique-"+v.national)){refuser("Identifiant déjà utilisé");continue;}
    let mereId:string|null=existant?.mereId??null,detailId:string|null=null;
    // Une vente d’archive n’exige aucune modification de sa généalogie déjà enregistrée.
    if(v.mere&&!existant){
      const meres=parNational.get(v.mere)??[];
      if(meres.length!==1||meres[0].sexbov!=="F"||(national(meres[0].nunati)!==v.mere)||(meres[0].numeroNational&&national(meres[0].numeroNational)!==v.mere)||iso(meres[0].danais)! >= v.naissance){
        refuser("Mère non retrouvée ou incohérente");continue;
      }
      mereId=meres[0].id;
    }
    const details=detailsParNational.get(v.national)??[];
    if(!existant && (details.length>1 || details.some(d=>d.statut==="MORT_NE"||(d.sexe&&d.sexe!==v.sexe)||(d.animalId&&d.animalId!==animalId)||
      (mereId&&velages.get(d.velageId)?.vacheId!==mereId)))){
      refuser("Détail de naissance discordant");continue;
    }
    if(!existant&&mereId&&details.length===1&&!details[0].animalId)detailId=details[0].id;
    const legacy=trouverAncienneVente({travail:v.travail,annee:v.annee,categorie:v.categorie,mode:v.categorie==="veau"?"vif":"carcasse",poidsPayable:v.poidsPayable,montant:v.montant,sexe:v.sexe,acheteur:v.acheteur},etat.ventesHistoriques??[]);
    if(legacy.etat==="a_verifier"){refuser(legacy.raison);continue;}
    const ancienneVenteId=legacy.etat==="rapprochee"?legacy.vente.id:null;
    const ancienAcheteur=legacy.etat==="rapprochee"?legacy.vente.acheteur:null;
    const ancienneDate=legacy.etat==="rapprochee"?iso(legacy.vente.date):null;
    const categorieHistoriqueCorrigee=legacy.etat==="rapprochee"&&legacy.categorieCorrigee;
    actions.push({ligne:v,animalId,aCreer:!existant,mereId,detailId,ancienneVenteId,ancienAcheteur,ancienneDate,categorieHistoriqueCorrigee});
  }
  const empreinte=createHash("sha256").update(JSON.stringify({lignes,actions,ecarts,dejaPresents})).digest("hex");
  return {actions,ecarts,dejaPresents,empreinte};
}
export function donneesVente(v:VenteHistorique,animalId:string,ancienneVenteId:string|null=null,ancienAcheteur:string|null=null,ancienneDate:string|null=null){
  const prix=Number((v.montant/v.poidsPayable).toFixed(6));
  const vif=v.categorie==="veau";
  return {id:"vente-historique-"+v.national,animalId,date:new Date(v.sortie),type:vif?"ELEVAGE":"BOUCHERIE",
    categorieSortie:vif?"VEAU":"VACHE",sexeSortie:v.sexe,modeVente:vif?"VIF":"CARCASSE",acheteur:v.acheteur??ancienAcheteur,
    poids:v.poidsPayable,poidsVifVente:vif?v.poidsPayable:null,poidsCarcasse:vif?null:v.poidsPayable,
    prixKilo:prix,prixKgVif:vif?prix:null,prixKgCarcasse:vif?null:prix,prixDefinitifHT:v.montant,
    dateDebutEngr:v.debutEngraissement?new Date(v.debutEngraissement):null,
    notes:"Historique Excel / Synel · "+v.annee+" ligne "+v.ligne+" · Poids payable après réfaction, non pesée brute · Montant HT confirmé · Prix/kg équivalent montant/poids payable · Date sortie officielle Synel"+(v.dateExcel?" et date Excel concordante":" (date Excel non renseignée sur la ligne)")+marqueurAncienneVente(ancienneVenteId)+(ancienneVenteId&&ancienneDate?" · Date ancienne ligne : "+ancienneDate:"")+(ancienneVenteId&&!v.acheteur&&ancienAcheteur?" · Acheteur issu de la ligne historique":"")};
}
