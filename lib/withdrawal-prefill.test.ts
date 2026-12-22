import {test} from "node:test";
import assert from "node:assert/strict";
import {resoudreDelaisMedicament} from "./withdrawal-prefill.ts";
const ref={statut:"VALIDE",voie:"IM",delaiAttenteViandeJ:3,delaiAttenteLaitTraites:0};
const med={voie:"IM",delaiAttenteViandeJ:null,delaiAttenteLaitJ:null,preconisations:[ref]};
test("validated unique reference recovers missing meat days and zero milk withdrawal",()=>{
 const d=resoudreDelaisMedicament(med,"IM");
 assert.deepEqual(d,{viande:3,lait:0,laitTraites:0,conflit:false,sourceReference:true});
});
test("positive milkings are not days",()=>{
 const d=resoudreDelaisMedicament({...med,preconisations:[{...ref,delaiAttenteLaitTraites:4}]},"IM");
 assert.equal(d.lait,null);assert.equal(d.laitTraites,4);
});
test("unvalidated, ambiguous, wrong route and age conditional remain unknown",()=>{
 for(const preconisations of [[{...ref,statut:"A_VERIFIER"}],[ref,{...ref,delaiAttenteViandeJ:5}],[{...ref,voie:"SC"}],[{...ref,agePoidsConcerne:"avant un âge défini"}]]) {
  const d=resoudreDelaisMedicament({...med,preconisations},"IM");assert.equal(d.viande,null);assert.equal(d.lait,null);
 }
});
test("existing general values are retained, conflicts are not silently resolved and prohibitions are retained",()=>{
 assert.equal(resoudreDelaisMedicament({...med,preconisations:[],delaiAttenteViandeJ:2},"IM").viande,2);
 const conflit=resoudreDelaisMedicament({...med,delaiAttenteViandeJ:2},"IM");
 assert.equal(conflit.viande,null);assert.equal(conflit.conflit,true);
 assert.equal(resoudreDelaisMedicament({...med,delaiAttenteViandeJ:-1},"IM").viande,-1);
 assert.equal(resoudreDelaisMedicament({...med,delaiAttenteLaitJ:-1},"IM").lait,-1);
});

test("a prohibition is not a timed withdrawal",()=>{
 assert.equal(resoudreDelaisMedicament({...med,preconisations:[{...ref,delaiAttenteLaitTraites:-1}]},"IM").lait,-1);
});
