import {test} from "node:test";
import assert from "node:assert/strict";
import {normaliserUniteDose,lireDose,doseValide,doseFixeParAnimal} from "./dose-units.ts";
test("unités et synonymes sans conversion de quantité",()=>{
 for(const [a,b] of [["cc","ml"],["ML","ml"],["cp","comprimé"],["comprimé","comprimé"],["L","L"],["UI","UI"],["bolus","bolus"],["ml/kg",""],["inconnue",""]]) assert.equal(normaliserUniteDose(a),b);
});
test("décimales françaises et valeurs invalides",()=>{
 for(const s of ["2,5","2.5"," 2,5 "]) assert.equal(lireDose(s),2.5);
 for(const s of ["","0","-2","2 ml","2,5.1","1e3","NaN","Infinity"]) assert.equal(lireDose(s),null);
 assert.equal(doseValide("2,5",""),false);
 assert.equal(doseValide("2,5","cc"),true);
 assert.equal(doseValide("",""),true);
});

test("la dose fixe validée par animal est copiée sans calcul",()=>{
 const ref={statut:"VALIDE",dose:2.5,unite:"cc",doseBase:"ANIMAL"};
 const med={nom:"PRODUIT FICTIF",preconisations:[ref]};
 assert.deepEqual(doseFixeParAnimal(med),{dose:"2.5",unite:"ml"});
 for(const r of [
  {...ref,doseBase:"KG"}, {...ref,doseBase:"100KG"}, {...ref,doseBase:"QUARTIER"},
  {...ref,statut:"A_VERIFIER"}, {...ref,statut:"IMPORTE"},
  {...ref,agePoidsConcerne:"avant un âge défini"}, {...ref,dose:0}, {...ref,dose:null},
  {...ref,unite:"mg"}, {...ref,unite:"UI"}, {...ref,unite:null}, {...ref,unite:"ml/kg"},
 ]) assert.equal(doseFixeParAnimal({...med,preconisations:[r]}),null);
 assert.equal(doseFixeParAnimal({...med,preconisations:[]}),null);
 assert.equal(doseFixeParAnimal({...med,preconisations:[ref,{...ref,dose:3}]}),null);
 assert.equal(doseFixeParAnimal({...med,temporaire:true}),null);
 assert.equal(doseFixeParAnimal({...med,nom:"TOLFINE",dci:"inconnue"}),null);
});
