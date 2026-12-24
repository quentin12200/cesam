import test from "node:test";
import assert from "node:assert/strict";
import { motifTraitementFrise } from "./treatment-journal-reason.mjs";

test("motif et problème sanitaire enregistrés, sans doublon", () => {
  assert.equal(motifTraitementFrise("Diarrhée", {type:"Diarrhée",symptomes:[{libelle:"diarrhee"},{libelle:"Déshydratation"}]}), "Motif : Diarrhée · Déshydratation");
});
test("symptôme de l’événement associé si le médicament n’a pas de motif", () => {
  assert.equal(motifTraitementFrise(null,{type:"Boiterie",symptomes:[{libelle:"Boiterie"}]}), "Motif : Boiterie");
});
test("motif autonome ou ancien type explicite", () => {
  assert.equal(motifTraitementFrise("Plaie",undefined), "Motif : Plaie");
  assert.equal(motifTraitementFrise(null,{type:"Mammite"}), "Motif : Mammite");
});
test("note identifiée séparément, aucune supposition si vide", () => {
  assert.equal(motifTraitementFrise(null,{type:"Traitement",description:"Blessure observée"}), "Note : Blessure observée");
  assert.equal(motifTraitementFrise(" ",{type:"Soin"}), undefined);
  assert.equal(motifTraitementFrise(null,undefined), undefined);
});
