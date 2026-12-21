import assert from "node:assert/strict";
import test from "node:test";
import { joursAvantTermePourRappel } from "./animal-post-it.ts";

test("le rappel commence sept jours calendaires avant le terme, à minuit à Paris", () => {
  const terme = new Date("2026-03-30T00:00:00Z");
  assert.equal(joursAvantTermePourRappel(terme, new Date("2026-03-22T22:59:59Z")), null);
  assert.equal(joursAvantTermePourRappel(terme, new Date("2026-03-22T23:00:00Z")), 7);
});

test("le jour du terme et les jours de retard restent dans la période de rappel", () => {
  const terme = new Date("2026-03-30T00:00:00Z");
  assert.equal(joursAvantTermePourRappel(terme, new Date("2026-03-29T22:00:00Z")), 0);
  assert.equal(joursAvantTermePourRappel(terme, new Date("2026-03-30T22:00:00Z")), -1);
});
