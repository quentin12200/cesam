import test from "node:test";
import assert from "node:assert/strict";
import { marqueurEntreeEngraissement, marqueurClassementEngraissement, lireEngraissement } from "./animal-finishing.mjs";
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

test("la décision de réforme et le début d'engraissement gardent leurs propres motifs",()=>{
 const vache={...before,categorie:"VACHE"};
 const choix=marqueurClassementEngraissement(vache,"A_ENGRAISSER",undefined,now,"  Aplombs  ");
 assert.deepEqual(choix,{type:"a_engraisser",jour:"2026-12-24",motif:"Aplombs"});
 const trace={id:"choix",createdAt:now,revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{categorie:"VACHE"},conduite:choix}])};
 const attente=lireEngraissement(before,[trace]);
 assert.equal(attente.debut,null);
 assert.deepEqual(attente.decisions,[{id:"choix",jour:"2026-12-24",motif:"Aplombs"}]);
 const entreeDate=new Date("2026-12-26T10:00:00Z");
 const entree={id:"entree",createdAt:entreeDate,revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{categorie:"A_ENGRAISSER"},conduite:marqueurClassementEngraissement(before,"ENGRAISSEMENT",undefined,entreeDate,"Lot disponible")}])};
 const correction={id:"correction",createdAt:entreeDate,revertData:JSON.stringify([{op:"update",model:"animal",where:{id:"test"},data:{},conduite:{type:"engraissement",jour:"2026-12-25",correction:true}}])};
 const fini=lireEngraissement({...before,categorie:"ENGRAISSEMENT"},[correction,entree,trace]);
 assert.equal(fini.debut.jour,"2026-12-25");
 assert.equal(fini.debut.motif,"Lot disponible");
 assert.equal(fini.historique[0].motif,"Lot disponible");
 assert.equal(fini.decisions[0].motif,"Aplombs");
 assert.equal(marqueurClassementEngraissement(before,"A_ENGRAISSER",undefined,now,"autre"),undefined);
 assert.equal(marqueurClassementEngraissement({...before,statut:"SORTI"},"ENGRAISSEMENT",undefined,now,"test"),undefined);
 assert.deepEqual(marqueurClassementEngraissement(vache,"ENGRAISSEMENT",undefined,now,""),{type:"engraissement",jour:"2026-12-24"});
});
