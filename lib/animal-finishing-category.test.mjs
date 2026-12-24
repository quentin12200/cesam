import test from "node:test";
import assert from "node:assert/strict";
import { marqueurEntreeEngraissement, lireEngraissement } from "./animal-finishing.mjs";
const now=new Date("2026-12-24T10:00:00Z");
const before={id:"test",nutrav:"9999",categorie:"A_ENGRAISSER",statut:"ACTIF"};
test("passage en engraissement : date réelle du classement",()=>{
 const conduite=marqueurEntreeEngraissement(before,"ENGRAISSEMENT",undefined,now);
 assert.deepEqual(conduite,{type:"engraissement",jour:"2026-12-24"});
 const trace={id:"a",createdAt:now,revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{categorie:before.categorie},conduite}])};
 const result=lireEngraissement({...before,categorie:"ENGRAISSEMENT"},[trace]);
 assert.equal(result.debut?.jour,"2026-12-24");
 assert.equal(result.debut?.confirme,true);
 assert.equal(result.historique.length,1);
});
test("pas de nouvelle entrée pour classement identique, à engraisser ou animal sorti",()=>{
 assert.equal(marqueurEntreeEngraissement({...before,categorie:"ENGRAISSEMENT"},"ENGRAISSEMENT",undefined,now),undefined);
 assert.equal(marqueurEntreeEngraissement({ ...before,categorie:"VACHE" },"A_ENGRAISSER",undefined,now),undefined);
 assert.equal(marqueurEntreeEngraissement({...before,statut:"SORTI"},"ENGRAISSEMENT",undefined,now),undefined);
 assert.equal(marqueurEntreeEngraissement(before,"ENGRAISSEMENT","SORTI",now),undefined);
});
test("un cycle précédent ne devient pas la date du nouveau cycle",()=>{
 const marker=marqueurEntreeEngraissement(before,"ENGRAISSEMENT",undefined,now);
 const old={id:"old",createdAt:new Date("2026-10-01"),revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{categorie:"VACHE"},conduite:{type:"engraissement",jour:"2026-10-01"}}])};
 const exit={id:"exit",createdAt:new Date("2026-11-01"),revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{categorie:"ENGRAISSEMENT"}}])};
 const current={id:"now",createdAt:now,revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{categorie:"A_ENGRAISSER"},conduite:marker}])};
 const result=lireEngraissement({...before,categorie:"ENGRAISSEMENT"},[current,exit,old]);
 assert.equal(result.debut?.jour,"2026-12-24");
 assert.deepEqual(result.historique.map(x=>x.jour),["2026-12-24","2026-10-01"]);
});
