/**
 * Rapprochement des lignes financières historiques, sans les modifier.
 * Un numéro de travail seul (ou une date seule) ne prouve jamais une identité.
 */
export type AncienneVente={
  id:string; annee:number; typeAnimal:string; typeVente:string; nutrav:string|null; sexe:string|null;
  poidsVif:number|null; poidsCarc:number|null; total:number|null; acheteur:string|null; date:Date;
};
export type VenteEconomique={
  travail:string; annee:number; categorie:"veau"|"vache"; mode:"vif"|"carcasse";
  poidsPayable:number; montant:number; sexe:string|null; acheteur?:string|null;
};
type SortiePourFinance={
  id:string; type:string; date:Date; categorieSortie?:string|null; modeVente?:string|null;
  sexeSortie?:string|null; poidsVifVente?:number|null; poidsVif?:number|null; poidsCarcasse?:number|null;
  poids?:number|null; prixDefinitifHT?:number|null; notes?:string|null; acheteur?:string|null;
  animal:{nutrav:string;sexbov?:string;velageVeau?:{id:string}|null};
};
const norm=(s:string|null|undefined)=>(s??"").trim().toLowerCase();
const normNumero=(s:string|null|undefined)=>{const v=(s??"").trim();return /^\d{1,4}$/.test(v)&&Number(v)>0?v.padStart(4,"0"):null};
const cents=(n:number|null)=>n===null||!Number.isFinite(n)?null:Math.round(n*100);
const category=(v:string)=>["veau","veaux"].includes(norm(v))?"veau":norm(v).startsWith("vache")?"vache":null;
const acheteurNormalise=(v:string|null|undefined)=>norm(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
/** Le lot de factures peut contenir un libellé ancien « vache » pour un veau vif.
 * Identité confirmée, même numéro+année, même mode et mêmes poids/montant :
 * seul l’ancien libellé de catégorie sera corrigé dans les agrégats, jamais en base.
 */
export function trouverAncienneVente(v:VenteEconomique, historiques:AncienneVente[]) {
  const num=normNumero(v.travail);
  const candidates=num?historiques.filter(h=>h.annee===v.annee&&normNumero(h.nutrav)===num&&norm(h.typeVente)!=="mort"):[];
  if(!candidates.length)return {etat:"absente" as const};
  if(candidates.length!==1)return {etat:"a_verifier" as const,raison:"Plusieurs ventes Excel anciennes pour ce numéro et cette année"};
  const h=candidates[0], mode=norm(h.typeVente),cat=category(h.typeAnimal);
  if(mode!==v.mode)return {etat:"a_verifier" as const,raison:"Ancienne vente : poids vif ou carcasse discordant"};
  if(cat!==v.categorie&& !(cat==="vache"&&v.categorie==="veau"&&mode==="vif"))return {etat:"a_verifier" as const,raison:"Ancienne vente : catégorie discordante"};
  const poids=mode==="vif"?h.poidsVif:h.poidsCarc,total=cents(h.total),montant=cents(v.montant);
  if(poids===null||!Number.isFinite(poids)||Math.abs(poids-v.poidsPayable)>0.001||total===null||montant===null||Math.abs(total-montant)>1)
    return {etat:"a_verifier" as const,raison:"Ancienne vente : poids ou montant HT différent"};
  if(h.sexe && v.sexe && norm(h.sexe)!==norm(v.sexe))return {etat:"a_verifier" as const,raison:"Ancienne vente : sexe différent"};
  const ancienAcheteur=acheteurNormalise(h.acheteur),nouveauAcheteur=acheteurNormalise(v.acheteur);
  // Les abréviations (T. Vincent, Thibault Vincent) ne font pas échouer une
  // correspondance économique exacte ; des noms réellement disjoints la bloquent.
  if(ancienAcheteur&&nouveauAcheteur&&ancienAcheteur!==nouveauAcheteur){
    const mots=(val:string)=>norm(val).normalize("NFD").replace(/[\u0300-\u036f]/g,"").split(/[^a-z0-9]+/).filter(x=>x.length>=4);
    if(!mots(h.acheteur??"").some(x=>mots(v.acheteur??"").includes(x)))
      return {etat:"a_verifier" as const,raison:"Ancienne vente : acheteur différent"};
  }
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(h.id))return {etat:"a_verifier" as const,raison:"Identifiant historique invalide"};
  return {etat:"rapprochee" as const,vente:h,categorieCorrigee:cat!==v.categorie};
}
export function marqueurAncienneVente(id:string|null|undefined): string {
  return id?" · Vente historique rapprochée ["+id+"]":"";
}
export function ancienneVenteLiee(notes:string|null|undefined):string|null {
  return notes?.match(/(?:^| · )Vente historique rapprochée \[([a-zA-Z0-9_-]{1,128})\](?:$| · )/)?.[1]??null;
}
export function estVenteVeau(s:SortiePourFinance):boolean {
  if(s.categorieSortie)return s.categorieSortie==="VEAU";
  return s.animal.velageVeau!=null;
}
/** Les inscriptions héritées sont conservées. Seuls les doublons certains
 * sont omis du calcul et du registre synthétique. Le rapprochement explicite
 * reste prioritaire si le montant est corrigé ultérieurement sur la fiche. */
export function anciennesVentesNonComptabilisees<T extends AncienneVente>(historiques:T[],sorties:SortiePourFinance[]):T[] {
  const liees=new Set<string>();
  const clesSorties=new Set(sorties.map(s=>s.animal.nutrav+"|"+s.date.toISOString().slice(0,10)));
  for(const s of sorties){
    if(!/^vente-historique-FR\d{10}$/.test(s.id)||!s.notes?.includes("Poids payable après réfaction"))continue;
    const lien=ancienneVenteLiee(s.notes);
    if(lien){const h=historiques.find(v=>v.id===lien);
      if(h&&normNumero(h.nutrav)===normNumero(s.animal.nutrav)&&norm(h.typeVente)!=="mort")liees.add(h.id);
      continue;
    }
    // Compatibilité avec un import déjà effectué avant l’ajout du lien explicite.
    const mode=s.modeVente==="VIF"?"vif":s.modeVente==="CARCASSE"?"carcasse":null;
    const poids=mode==="vif"?(s.poidsVifVente??s.poids):(s.poidsCarcasse??s.poids);
    if(!mode||poids==null||s.prixDefinitifHT==null)continue;
    const v:VenteEconomique={travail:s.animal.nutrav,annee:s.date.getUTCFullYear(),categorie:estVenteVeau(s)?"veau":"vache",mode,
      poidsPayable:poids,montant:s.prixDefinitifHT,sexe:s.sexeSortie??s.animal.sexbov??null,acheteur:s.acheteur};
    const match=trouverAncienneVente(v,historiques);if(match.etat==="rapprochee")liees.add(match.vente.id);
  }
  return historiques.filter(h=>!liees.has(h.id)&&(!h.nutrav||!clesSorties.has(h.nutrav+"|"+h.date.toISOString().slice(0,10))));
}
