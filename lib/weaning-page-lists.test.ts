import test from "node:test";
import assert from "node:assert/strict";
import {weaningPageLists,type WeaningHistoryRow} from "./weaning-page-lists.ts";
import type {WeaningDryOffCandidate} from "./weaning-dry-off.ts";

const candidate=(id:string,overrides:Partial<WeaningDryOffCandidate>={}):WeaningDryOffCandidate=>({
 calf:{id,nutrav:"0001",nobovi:null,birthDate:"2026-01-01T12:00:00.000Z",weaned:false,weaningDate:null},
 mother:{id:"mother",nutrav:"0002",nobovi:null,driedOff:false,dryOffDate:null},cycleId:"cycle",cycleDate:"2026-01-01",
 cycleCalfCount:1,cycleWeanedCount:0,cyclePendingCount:1,willAutoDryOff:true,recentlyWeaned:false,reversibleUntil:null,
 automaticDryOffAtWeaning:false,window:"NOW",thresholdDate:"2026-07-01",anticipationDate:"2026-06-01",reachedThresholdToday:false,needsWeaning:true,needsDryOff:true,...overrides
});
const history=(id:string,date="2026-07-25T10:00:00.000Z"):WeaningHistoryRow=>({id,nutrav:"0001",nobovi:null,birthDate:"2026-01-01T12:00:00.000Z",weaningDate:date,ageWeaningDays:205,recent:true,motherNutrav:"0002",motherName:null});
test("le sevrage réversible et son historique n'apparaissent qu'une fois, même numéro réutilisé conservé",()=>{
 const recent=candidate("a",{recentlyWeaned:true,needsWeaning:false,reversibleUntil:"2026-07-25T22:00:00.000Z"});
 const lists=weaningPageLists([recent],[history("a"),history("b")]);
 assert.equal(lists.now.length,0);assert.equal(lists.done.length,2);
 assert.equal(lists.done.find(x=>x.id==="a")?.kind,"candidate");
 assert.equal(lists.done.find(x=>x.id==="b")?.kind,"history");
});
test("après annulation une ligne à sevrer prime sur l'ancien historique",()=>{
 const lists=weaningPageLists([candidate("a")],[history("a")]);
 assert.deepEqual(lists.now.map(x=>x.calf.id),["a"]);assert.equal(lists.done.length,0);
});
test("après expiration de la fenêtre d'annulation, l'historique subsiste une seule fois",()=>{
 const lists=weaningPageLists([],[history("a"),history("a")]);
 assert.equal(lists.done.length,1);assert.equal(lists.done[0].kind,"history");
});
test("à prévoir et à faire sont distincts et les sevrages sont triés par date",()=>{
 const lists=weaningPageLists([candidate("a"),candidate("b",{window:"SOON"})],[history("old","2026-07-01T12:00:00.000Z"),history("new")]);
 assert.deepEqual(lists.now.map(x=>x.calf.id),["a"]);assert.deepEqual(lists.soon.map(x=>x.calf.id),["b"]);
 assert.deepEqual(lists.done.map(x=>x.id),["new","old"]);
});
