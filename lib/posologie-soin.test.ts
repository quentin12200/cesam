import test from "node:test";
import assert from "node:assert/strict";
import { doseFixeSoin, lirePosologiePratique, voieProposeeSoin, fichePosologieIncoherente } from "./posologie-soin.ts";

const regle = { dose: 1.25, unite: "cc", doseBase: "ANIMAL", voie: "Sous-cutanée", statut: "VALIDE", indicationMotif: null };
test("une dose fixe validée et sans condition remplit la quantité et l’unité", () => {
  assert.equal(voieProposeeSoin([regle], null), "SC");
  assert.equal(lirePosologiePratique(regle), "1,25 mL par animal");
  assert.deepEqual(doseFixeSoin([regle], "SC"), {dose: "1.25", unite: "ml"});
});
test("une dose au poids reste un rappel, quelle que soit sa base", () => {
  for (const [base, label] of [["KG", "kg"], ["100KG","100 kg"], ["10 KG","10 kg"]]) {
    const pond = {...regle, doseBase: base};
    assert.equal(lirePosologiePratique(pond), `1,25 mL par ${label}`);
    assert.equal(doseFixeSoin([pond], "SC"), null);
  }
});
test("ne pas présenter la masse pharmacologique comme dose de produit et ne pas deviner la base", () => {
  assert.equal(lirePosologiePratique({...regle, unite:"mg"}), null);
  assert.equal(lirePosologiePratique({...regle, doseBase:null}), null);
  assert.equal(doseFixeSoin([{...regle, unite:"mg"}], "SC"), null);
});
test("pas de remplissage automatique si le cas, la voie ou la validation ne concordent pas", () => {
  for (const patch of [{voie:"IV / SC"}, {voie:null}, {statut:"IMPORTE"}, {agePoidsConcerne:"lot fictif"}, {categorieAnimaux:"Adultes"}, {indicationMotif:"Condition fictive"}, {dose:0}]) {
    assert.equal(doseFixeSoin([{...regle,...patch}], "SC"), null);
  }
  assert.equal(doseFixeSoin([regle], "IM"), null);
  assert.equal(doseFixeSoin([regle, {...regle, dose:5}], "SC"), null);
  assert.equal(doseFixeSoin([regle], "SC", true), null);
  assert.equal(voieProposeeSoin([regle,{...regle,voie:"IM"}], "SC"), "");
  assert.equal(fichePosologieIncoherente({nom:"TOLFINE",dci:null}), true);
});
