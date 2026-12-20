import test from "node:test";
import assert from "node:assert/strict";
import {ageMinimalColle, aliasColles, conserverCollagePharmacie, lireCollagePharmacie, suggestionNasalgen} from "./ordonnance-collage-pharmacie.ts";

const p = {nom:"BOVILIS NASALGEN C 1 D. + SOLV", presentation:"1 dose + solvant", quantite:"2", lot:"", voie:"NASALE", precautions:"Pour l’immunisation active des bovins à partir du jour de la naissance. Renouvellement interdit."};
test("une fiche courte est suggérée, jamais un homonyme ou une variante", () => {
  const nas = {nom:"NASALGEN"};
  assert.equal(suggestionNasalgen(p.nom,[nas]),nas);
  assert.equal(suggestionNasalgen("BOVILIS NASALGEN C PLUS", [nas]),null);
  assert.equal(suggestionNasalgen(p.nom,[{nom:"NASALGEN B"}]),null);
});
test("transcription, alias et âge sont distincts et les données précédentes restent intactes", () => {
  const non = conserverCollagePharmacie('{"other":"keep"}',p,false,false)!;
  assert.equal(lireCollagePharmacie(non)?.ageMinimalRetenu,null);
  assert.deepEqual(aliasColles([{evidenceJson:non}]),[]);
  const oui = conserverCollagePharmacie(non,p,true,true)!;
  assert.equal(JSON.parse(oui).other,"keep");
  assert.equal(lireCollagePharmacie(oui)?.ageMinimalRetenu,"Dès la naissance");
  assert.deepEqual(aliasColles([{evidenceJson:oui}]),[p.nom]);
  const autre = conserverCollagePharmacie(oui,{...p,precautions:"À partir de l’âge de 7 jours."},true,false)!;
  assert.equal(lireCollagePharmacie(autre)?.ageMinimalRetenu,"Dès la naissance");
  assert.equal(ageMinimalColle("Ne pas administrer à partir de la naissance."),null);
  assert.equal(ageMinimalColle("Début de l’immunité : 5 jours"),null);
});
