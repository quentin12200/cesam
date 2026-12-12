import assert from "node:assert/strict";
import test from "node:test";
import { billedValuesByAnimal } from "./sale-ticket-summary.ts";

const males = Array.from({length:8}, (_, i) => ({id:`m${i}`, sexe:"M", mode:"VIF", poids:i === 0 ? 472 : null}));
const females = Array.from({length:4}, (_, i) => ({id:`f${i}`, sexe:"F", mode:"VIF", poids:null}));
const carcass = {id:"c", sexe:"M", mode:"CARCASSE", poids:null};
const lines = [...males, ...females, carcass];
const groups = [{key:"M-VIF", poids:3371, prix:5.2},{key:"F-VIF", poids:1624, prix:4.8}];

test("shows the billed average and price for each sex without changing individual weight", () => {
  const out = billedValuesByAnimal(groups, lines, false);
  assert.equal(out.size, 12);
  for (const l of males) assert.deepEqual(out.get(l.id), {averageKg:421.375, price:5.2, totalHT:2191.15});
  for (const l of females) assert.deepEqual(out.get(l.id), {averageKg:406, price:4.8, totalHT:1948.8});
  assert.equal(new Intl.NumberFormat("fr-FR", {maximumFractionDigits:2}).format(out.get("m0")!.averageKg),"421,38");
  assert.equal(males[0].poids, 472);
});
test("whole-lot billing does not mix live and carcass entries", () => {
  const out = billedValuesByAnimal([{key:"lot-VIF", poids:4995, prix:null}], lines, false);
  assert.deepEqual(out.get("m0"), {averageKg:4995/12, price:null, totalHT:null});
  assert.deepEqual(out.get("f0"), {averageKg:4995/12, price:null, totalHT:null});
  const pricedLot = billedValuesByAnimal([{key:"lot-VIF", poids:4995, prix:5}], lines, false);
  assert.equal(pricedLot.get("f0")?.price, 5);
  assert.equal(pricedLot.has("c"), false);
  assert.equal(out.has("c"), false);
});
test("does not display stale or overlapping billed values", () => {
  assert.equal(billedValuesByAnimal(groups,lines,true).size,0);
  assert.equal(billedValuesByAnimal([...groups,{key:"lot-VIF", poids:4995, prix:null}],lines,false).size,0);
});

test("allocates the billed total to the cent when it does not divide evenly", () => {
  const values = billedValuesByAnimal([{key:"lot-VIF", poids:100, prix:1}], lines, false);
  const amounts = [...values.values()].map(({totalHT}) => Math.round(totalHT! * 100));
  assert.deepEqual(amounts, [834, 834, 834, 834, 833, 833, 833, 833, 833, 833, 833, 833]);
  assert.equal(amounts.reduce((sum, amount) => sum + amount, 0), 10000);
});
