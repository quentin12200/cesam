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

test("seule une référence fixe, validée et sans ambiguïté préremplit la dose", () => {
  const reference = { statut: "VALIDE", doseBase: "ANIMAL", dose: 2, unite: "ml" };
  const medicament = { nom: "Produit fictif", preconisations: [reference] };
  assert.deepEqual(doseFixeParAnimal(medicament), { dose: "2", unite: "ml" });
  for (const variation of [
    { doseBase: "KG" },
    { doseBase: "100KG" },
    { statut: "A_VERIFIER" },
    { agePoidsConcerne: "Catégorie de poids fictive" },
    { unite: "mg" },
  ]) {
    assert.equal(doseFixeParAnimal({ ...medicament, preconisations: [{ ...reference, ...variation }] }), null);
  }
  assert.equal(doseFixeParAnimal({ ...medicament, preconisations: [reference, reference] }), null);
  assert.equal(doseFixeParAnimal({ ...medicament, temporaire: true }), null);
});
