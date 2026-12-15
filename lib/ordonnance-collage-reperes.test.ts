import test from "node:test";
import assert from "node:assert/strict";
import { correspondancesPharmacieCollage, normaliserVoiesCollage } from "./ordonnance-collage-reperes.ts";

test("normalise les voies reconnues selon les codes de la pharmacie", () => {
  for (const forme of ["Sous-cutanée", "sous cutanee", "voie sous-cutanée", "Sous-cutanée, côté du cou", "SC", "S.C."]) {
    assert.equal(normaliserVoiesCollage(forme), "SC");
  }
  assert.equal(normaliserVoiesCollage("intranasale"), "NASALE");
  assert.equal(normaliserVoiesCollage("intra-musculaire"), "IM");
  assert.equal(normaliserVoiesCollage("intraveineuse, intramusculaire ou sous-cutanée"), "IV / IM / SC");
  assert.equal(normaliserVoiesCollage("injectable"), null);
  assert.equal(normaliserVoiesCollage("SC ou injectable"), null);
});

test("reconnaît les libellés de l'ordonnance contre le catalogue de Césame", () => {
  const catalogue = [
    { nom: "BOVILIS BOVIGRIP" }, { nom: "BOVILIS CRYPTIUM" }, { nom: "ROTAVEC CORONA" },
    { nom: "DIURIZONE INJECTABLE" }, { nom: "TENALINE L.A." }, { nom: "DRAXXIN" },
    { nom: "FICTIF A", aliases: ["Ancien nom A"] },
  ];
  for (const [lu, attendu] of [
    ["Bovilis Bovigrip susp. inj. fl. 50 ml (10 doses)", "BOVILIS BOVIGRIP"],
    ["Bovilis Rotavec Corona émulsion injectable pour bovins", "ROTAVEC CORONA"],
    ["Ténaline LA", "TENALINE L.A."],
    ["TENALINE LA CLAS SOL INJ FL. 250 ML", "TENALINE L.A."],
    ["Diurizone","DIURIZONE INJECTABLE"],
    ["Draxxin solution injectable 1 ml","DRAXXIN"],
    ["ancien nom A","FICTIF A"],
  ]) assert.equal(correspondancesPharmacieCollage(lu, catalogue)[0]?.nom, attendu, lu);
});

test("ne supprime pas les concentrations et ne tranche pas entre deux correspondances", () => {
  const a = { nom: "DRAXXIN 25 MG/ML" };
  const b = { nom: "DRAXXIN 100 MG/ML" };
  assert.deepEqual(correspondancesPharmacieCollage("DRAXXIN", [a,b]), []);
  assert.deepEqual(correspondancesPharmacieCollage("DRAXXIN 25 MG/ML", [a,b]), [a]);
  assert.equal(correspondancesPharmacieCollage("nom ancien", [
    { nom: "A", aliases: ["nom ancien"] }, { nom: "B", aliases: ["nom ancien"] },
  ]).length, 2);
});
