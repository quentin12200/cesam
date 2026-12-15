import test from "node:test";
import assert from "node:assert/strict";
import { lireLignesCatalogue, propositionOrdonnance } from "./ordonnance-catalogue.ts";

test("propose voie et contenu, sans quantité délivrée", () => {
  assert.deepEqual(propositionOrdonnance({ voie: "SC", formats: [{ doses: 10, quantiteFlacon: 50, uniteFlacon: "ml" }] }),
    { voieExtraite: "SC", conditionnement: "flacon de 50 ml · 10 doses" });
});
test("ne choisit pas entre deux présentations et ignore les fiches provisoires", () => {
  const format = { doses: 2, quantiteFlacon: 10, uniteFlacon: "ml" };
  assert.deepEqual(propositionOrdonnance({ voie: "À vérifier", formats: [format, { ...format, doses: 4 }] }), { voieExtraite: "", conditionnement: "" });
  assert.deepEqual(propositionOrdonnance({ voie: "SC", temporaire: true, formats: [format] }), { voieExtraite: "", conditionnement: "" });
});
test("valide les identifiants, pas des noms libres ni des doublons", () => {
  assert.equal(lireLignesCatalogue([{ medicamentId: "a" }, { medicamentId: "a" }]), null);
  assert.equal(lireLignesCatalogue([{ nom: "texte" }]), null);
  assert.deepEqual(lireLignesCatalogue([{ medicamentId: "xy", voieExtraite: "  IM ", conditionnement: "" }]),
    [{ medicamentId: "xy", voieExtraite: "IM", conditionnement: null }]);
});
