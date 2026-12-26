import { test } from "node:test";
import assert from "node:assert/strict";
import { dosePharmacieValidee, propositionDosePharmacie } from "./vaccine-administration.ts";
const p = {id:"fictif",statut:"VALIDE",voie:"IN",dose:1.75,unite:"millilitre",doseBase:"ANIMAL"};
test("dose validée par animal de la pharmacie et voie compatible", () => {
  assert.deepEqual(dosePharmacieValidee({preconisations:[p],voieLiaison:"intranasale"}), {voie:"IN",dose:1.75,unite:"ml"});
});
test("absence, brouillon, dose par kg, unité absente, choix ambigu : formulaire requis", () => {
  for (const preconisations of [[],[{...p,statut:"A_VERIFIER"}],[{...p,doseBase:"KG"}],[{...p,unite:null}],[{...p,dose:0}],[{...p,categorieAnimaux:"Adultes"}],[p,{...p,id:"autre",dose:4}]]) {
    assert.equal(dosePharmacieValidee({preconisations}),null);
  }
  assert.equal(dosePharmacieValidee({preconisations:[p],voieLiaison:"IM"}),null);
  assert.equal(dosePharmacieValidee({preconisations:[p],preconisationLieeId:"autre"}),null);
  assert.deepEqual(dosePharmacieValidee({preconisations:[p,{...p,id:"autre",dose:4}],preconisationLieeId:"fictif"}),{voie:"IN",dose:1.75,unite:"ml"});
});

test("une préconisation fixe validée et contextuelle peut être proposée sans auto-validation", () => {
  const ref = {id:"cryptium",statut:"VALIDE",voie:"Sous-cutanée",dose:2,unite:"ml",doseBase:"ANIMAL",categorieAnimaux:"Vaches et génisses",agePoidsConcerne:"Avant vêlage"};
  const options = {preconisations:[ref], voieLiaison:"SC"};
  assert.equal(dosePharmacieValidee(options),null);
  assert.deepEqual(propositionDosePharmacie(options),{voie:ref.voie,dose:2,uniteDosage:"ml",contexte:"Vaches et génisses · Avant vêlage"});
  for(const preconisations of [[],[{...ref,statut:"A_VERIFIER"}],[{...ref,doseBase:"KG"}],[{...ref,unite:null}],[ref,{...ref,id:"autre",dose:4}]]) {
    assert.equal(propositionDosePharmacie({...options,preconisations}),null);
  }
  assert.equal(propositionDosePharmacie({...options,voieLiaison:"IM"}),null);
  assert.equal(propositionDosePharmacie({...options,preconisationLieeId:"inconnue"}),null);
});
