import test from "node:test";
import assert from "node:assert/strict";
import {heatCancellationStep,readHeatCancellation} from "../lib/heat-cancellation.mjs";
const heat = {id:"fake-heat",animalId:"fake-cow",date:new Date("2026-12-23T08:30:00Z"),notes:"Fictif",createdAt:new Date("2026-12-23T08:32:00Z"),updatedAt:new Date("2026-12-23T09:00:00Z")};
test("archive round-trip conservant exactement identité, date, notes et horodatages",()=>{
  const step = heatCancellationStep(heat);
  assert.deepEqual(readHeatCancellation(JSON.stringify(step)),{...heat,date:heat.date.toISOString(),createdAt:heat.createdAt.toISOString(),updatedAt:heat.updatedAt.toISOString()});
});
test("une archive incomplète ou d'un autre type ne peut pas être restaurée comme chaleur",()=>{
  assert.equal(readHeatCancellation("JSON corrompu"),null);
  assert.equal(readHeatCancellation(JSON.stringify({op:"delete",model:"chaleur",data:heat})),null);
  assert.equal(readHeatCancellation(JSON.stringify({op:"create",model:"animal",data:heat})),null);
  assert.equal(readHeatCancellation(JSON.stringify({op:"create",model:"chaleur",data:{...heat,date:"invalide"}})),null);
  assert.equal(readHeatCancellation(JSON.stringify({op:"create",model:"chaleur",data:{...heat,animalId:""}})),null);
});
