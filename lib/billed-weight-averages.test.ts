import assert from "node:assert/strict";
import test from "node:test";
import { billedWeightAverages } from "./sale-ticket-summary.ts";

const males = Array.from({length:8}, (_, i) => ({id:`m${i}`, sexe:"M", mode:"VIF", poids:i === 0 ? 472 : null}));
const females = Array.from({length:4}, (_, i) => ({id:`f${i}`, sexe:"F", mode:"VIF", poids:null}));
const carcass = {id:"c", sexe:"M", mode:"CARCASSE", poids:null};
const lines = [...males, ...females, carcass];
const groups = [{key:"M-VIF", poids:3371, prix:5.2},{key:"F-VIF", poids:1624, prix:4.8}];

test("separates male and female averages, with no change to individual weight", () => {
  const out = billedWeightAverages(groups, lines, false);
  assert.equal(out.size, 12);
  for (const l of males) assert.equal(out.get(l.id), 421.375);
  for (const l of females) assert.equal(out.get(l.id), 406);
  assert.equal(new Intl.NumberFormat("fr-FR", {maximumFractionDigits:2}).format(out.get("m0")!),"421,38");
  assert.equal(males[0].poids, 472);
});
test("whole-lot averages do not mix live and carcass weights", () => {
  const out = billedWeightAverages([{key:"lot-VIF", poids:4995, prix:null}], lines, false);
  assert.equal(out.get("m0"), 4995/12);
  assert.equal(out.get("f0"), 4995/12);
  assert.equal(out.has("c"), false);
});
test("does not display stale or overlapping billed weights", () => {
  assert.equal(billedWeightAverages(groups,lines,true).size,0);
  assert.equal(billedWeightAverages([...groups,{key:"lot-VIF", poids:4995, prix:null}],lines,false).size,0);
});
