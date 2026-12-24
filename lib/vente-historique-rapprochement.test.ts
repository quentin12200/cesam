import test from "node:test";
import assert from "node:assert/strict";
import { trouverAncienneVente, ancienneVenteLiee, marqueurAncienneVente, anciennesVentesNonComptabilisees, estVenteVeau, type AncienneVente, type VenteEconomique } from "./vente-historique-rapprochement.ts";
const old:AncienneVente={id:"old-1",annee:2025,typeAnimal:"Veaux",typeVente:"Vif",nutrav:"983",sexe:"F",poidsVif:434,poidsCarc:null,total:2647.4,acheteur:"NATERA",date:new Date("2025-01-01")};
const v:VenteEconomique={travail:"0983",annee:2025,categorie:"veau",mode:"vif",poidsPayable:434,montant:2647.4,sexe:"F",acheteur:"Natera"};
test("même vente malgré date ancienne et zéro initial",()=>{
 const match=trouverAncienneVente(v,[old]);
 assert.equal(match.etat,"rapprochee");
 if(match.etat==="rapprochee")assert.equal(match.vente.id,"old-1");
});
test("catégorie héritée vache corrigée pour un veau vif, pas la donnée source",()=>{
 const bad={...old,typeAnimal:"vaches"};
 const match=trouverAncienneVente(v,[bad]);
 assert.equal(match.etat,"rapprochee");
 if(match.etat==="rapprochee")assert.equal(match.categorieCorrigee,true);
 assert.equal(bad.typeAnimal,"vaches");
});
test("refuser une différence de nature, de prix ou une ambiguïté",()=>{
 assert.equal(trouverAncienneVente(v,[{...old,typeVente:"carcasse",poidsCarc:434}]).etat,"a_verifier");
 assert.equal(trouverAncienneVente(v,[{...old,total:2600}]).etat,"a_verifier");
 assert.equal(trouverAncienneVente(v,[old,{...old,id:"old-2"}]).etat,"a_verifier");
 assert.equal(trouverAncienneVente(v,[{...old,sexe:"M"}]).etat,"a_verifier");
 assert.equal(trouverAncienneVente(v,[{...old,acheteur:"autre marchand"}]).etat,"a_verifier");
 assert.equal(trouverAncienneVente(v,[{...old,annee:2024}]).etat,"absente");
});
test("un centime de calcul ancien n’empêche pas un rapprochement exact",()=>{
 assert.equal(trouverAncienneVente(v,[{...old,total:2647.39}]).etat,"rapprochee");
});
const sortie={id:"vente-historique-FR1234560983",type:"ELEVAGE",date:new Date("2025-03-18"),
 categorieSortie:"VEAU",modeVente:"VIF",sexeSortie:"F",poidsVifVente:434,prixDefinitifHT:2647.4,
 notes:"Historique Excel / Synel · Poids payable après réfaction"+marqueurAncienneVente(old.id),
 animal:{nutrav:"0983",sexbov:"F",velageVeau:null}};
test("les deux sources comptent la même vente une fois, même hors année après correction",()=>{
 assert.equal(estVenteVeau(sortie),true);
 assert.equal(ancienneVenteLiee(sortie.notes),old.id);
 const untouched={...old,id:"old-2",nutrav:"982"};
 assert.deepEqual(anciennesVentesNonComptabilisees([old,untouched],[sortie]),[untouched]);
 assert.deepEqual(anciennesVentesNonComptabilisees([old],[{...sortie,date:new Date("2026-01-01"),prixDefinitifHT:2600}]),[]);
 assert.deepEqual(anciennesVentesNonComptabilisees([old],[{...sortie,id:"autre",date:new Date("2025-03-18")}]),[old]);
});
test("compatibilité import ancien, sans rapprochement hasardeux",()=>{
 const sansMarqueur={...sortie,notes:"Poids payable après réfaction"};
 assert.deepEqual(anciennesVentesNonComptabilisees([old],[sansMarqueur]),[]);
 assert.deepEqual(anciennesVentesNonComptabilisees([old],[{...sansMarqueur,prixDefinitifHT:2000}]),[old]);
});
