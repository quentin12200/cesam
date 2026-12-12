import test from "node:test";
import assert from "node:assert/strict";
import { billedRecordFits,billedSummary,billedValuesByAnimal,saleTicketSummary,ticketTotals } from "./sale-ticket-summary.ts";
test("poids renseignés seulement, prix moyen pondéré et absence distincte de zéro",()=>{
  assert.deepEqual(saleTicketSummary([{poids:400,prix:5},{poids:100,prix:4},{poids:null,prix:null}]),
    {count:3,weighed:2,priced:2,totalKg:500,averageKg:250,totalHT:2400,weightedPrice:4.8});
  assert.equal(saleTicketSummary([{poids:null,prix:null}]).averageKg,null);
});
test("bordereau de deux sous-lots sans aucun poids individuel",()=>{
  const males={key:"M-VIF",poids:3371,prix:5.2}, females={key:"F-VIF",poids:1624,prix:4.8};
  const lines=[...Array.from({length:8},()=>({sexe:"M",mode:"VIF"})),...Array.from({length:4},()=>({sexe:"F",mode:"VIF"}))];
  assert.ok(billedRecordFits([males,females],lines));
  assert.equal(males.poids+females.poids,4995);
  assert.equal(Math.round((billedSummary(males,8).totalHT!+billedSummary(females,4).totalHT!)*100)/100,25324.4);
  const whole={key:"lot-VIF",poids:4995,prix:null};
  assert.ok(billedRecordFits([whole],lines));
  assert.equal(billedSummary(whole,12).averageKg,416.25);
  assert.ok(!billedRecordFits([whole,males,females],lines));
});

test("le total du ticket additionne les montants de groupe et les lignes hors bordereau", () => {
  const lines = [
    {id:"m1",sexe:"M",mode:"VIF",poids:120,prix:4},
    {id:"m2",sexe:"M",mode:"VIF",poids:null,prix:null},
    {id:"m3",sexe:"M",mode:"VIF",poids:null,prix:null},
    {id:"f1",sexe:"F",mode:"VIF",poids:300,prix:null},
    {id:"f2",sexe:"F",mode:"CARCASSE",poids:200,prix:7},
  ];
  const billed = billedValuesByAnimal([{key:"M-VIF",poids:100,prix:1}], lines, false);
  assert.deepEqual(ticketTotals(lines, billed), {
    totalHT:1500, priced:4, weights:new Map([["VIF",400],["CARCASSE",200]]),
  });
  const missingPrice = billedValuesByAnimal([{key:"M-VIF",poids:100,prix:null}], lines, false);
  assert.equal(ticketTotals(lines, missingPrice).totalHT, 1400);
  assert.equal(ticketTotals(lines.slice(0, 3), missingPrice).totalHT, null);
  assert.equal(ticketTotals([{...lines[0], prix:0}], new Map()).totalHT, 0);
});
