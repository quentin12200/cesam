import assert from "node:assert/strict";
import test from "node:test";
import { tempsEcouleFrise } from "./animal-frise-age.ts";

const maintenant = "2026-12-20T23:10:00Z";
test("compare les jours de Paris, y compris au passage de minuit", () => {
  assert.equal(tempsEcouleFrise("2026-12-20T22:40:00Z", maintenant), "Il y a 1 j");
  assert.equal(tempsEcouleFrise("2026-12-20T23:00:00Z", maintenant), "Aujourd’hui");
});
test("formate les mois et jours passés sans inventer de délai futur", () => {
  assert.equal(tempsEcouleFrise("2026-10-19T13:00:00Z", maintenant), "Il y a 2 m 2 j");
  assert.equal(tempsEcouleFrise("2026-12-22T13:00:00Z", maintenant), null);
  assert.equal(tempsEcouleFrise("inconnue", maintenant), null);
});
