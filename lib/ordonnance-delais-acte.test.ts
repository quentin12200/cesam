import test from "node:test";
import assert from "node:assert/strict";
import { proposerDelaisOrdonnanceActe } from "./ordonnance-delais-acte.ts";

const acte = { medicamentId: "A", ordonnanceId: null, ordonnanceNumero: null, statut: "TERMINE",
  dateDebut: new Date("2026-11-16"), dureeJours: 1, delaiAttenteViandeJ: null, delaiAttenteLaitJ: null };
const ligne = { medicamentId: "A", statutCorrespondance: "matched", delaiAttenteViande: 0, delaiAttenteAbats: 0, delaiAttenteLait: 0,
  ordonnance: { id: "OA", numero: "FICTIF[V]", date: new Date("2026-11-09"), dateDelivrance: null, statut: "VALIDE" } };

test("propose un vrai zéro sans remplacer un délai existant ou l’indication interdit", () => {
  const prop = proposerDelaisOrdonnanceActe({...acte, delaiAttenteViandeJ: -1}, [ligne]);
  assert.equal(prop?.lait,0);
  assert.equal(prop?.viande,null);
  assert.equal(prop?.rattacher,true);
  assert.equal(proposerDelaisOrdonnanceActe({...acte, ordonnanceId:"OA"},[ligne])?.rattacher,false);
});

test("refuse autre médicament, autre ordonnance liée, ambiguïté et ordonnance postérieure", () => {
  assert.equal(proposerDelaisOrdonnanceActe(acte,[{...ligne,medicamentId:"B"}]),null);
  assert.equal(proposerDelaisOrdonnanceActe({...acte,ordonnanceId:"OB"},[ligne]),null);
  assert.equal(proposerDelaisOrdonnanceActe(acte,[ligne,{...ligne, ordonnance:{...ligne.ordonnance,id:"OB"}}]),null);
  assert.equal(proposerDelaisOrdonnanceActe(acte,[{...ligne,ordonnance:{...ligne.ordonnance,date:new Date("2026-11-17")}}]),null);
  assert.equal(proposerDelaisOrdonnanceActe({...acte,statut:"ANNULE"},[ligne]),null);
});

test("ne remplace jamais l’inconnu par zéro ni ne fusionne viande et abats différents", () => {
  assert.equal(proposerDelaisOrdonnanceActe(acte,[{...ligne,delaiAttenteViande:null,delaiAttenteLait:null}]),null);
  const p = proposerDelaisOrdonnanceActe(acte,[{...ligne,delaiAttenteAbats:3}]);
  assert.equal(p?.viande,null);
  assert.equal(p?.lait,0);
});
