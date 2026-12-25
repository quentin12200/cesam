import test from "node:test";
import assert from "node:assert/strict";
import {planWeaningCorrection,type CorrectionLog,type CorrectionCalf,type CorrectionMother} from "./weaning-correction.ts";
const date=new Date("2026-10-12T10:00:00Z");
const calf: CorrectionCalf={id:"calf-A",nutrav:"0123",statut:"ACTIF",dateSevrage:date};
const mother:CorrectionMother={id:"mother-A",nutrav:"4567",tarieFaite:true,dateTarie:date,cycleId:"cycle-A"};
const calfStep={op:"update",model:"animal",where:{id:calf.id},data:{sevreFait:false,dateSevrage:null}};
const motherStep={op:"update",model:"animal",where:{id:mother.id},data:{tarieFaite:false,dateTarie:null}};
const rec=(id:string,type:string,when:Date,data:unknown):CorrectionLog=>({id,type,createdAt:when,revertData:JSON.stringify(data)});
const original=rec("original","SEVRAGE_TARISSEMENT_AUTO",date,[calfStep,motherStep]);
test("annulation ancienne : le tarissement automatique de ce même acte et ce cycle est corrigible",()=>{
 const plan=planWeaningCorrection(calf,mother,[original]);
 assert.equal(plan.restoreMother,true);assert.equal(plan.originalLogId,"original");
});
test("un tarissement manuel ultérieur reste intact",()=>{
 const manual=rec("manual","TARISSEMENT_MANUEL",new Date("2026-10-18T10:00:00Z"),[motherStep]);
 const plan=planWeaningCorrection(calf,mother,[original,manual]);
 assert.equal(plan.restoreMother,false);assert.equal(plan.motherCurrentlyTarie,true);
});
test("un vêlage plus récent, une sortie, une date différente ne changent pas la mère",()=>{
 assert.equal(planWeaningCorrection(calf,null,[original]).restoreMother,false);
 assert.equal(planWeaningCorrection({...calf,statut:"SORTI"},mother,[original]).restoreMother,false);
 assert.equal(planWeaningCorrection(calf,{...mother,dateTarie:new Date("2026-10-20")},[original]).restoreMother,false);
});
test("une date backfillée ou un numéro court seul ne prouve pas le lien",()=>{
 assert.equal(planWeaningCorrection(calf,mother,[]).originalLogId,null);
 const short=rec("short","SEVRAGE_TARISSEMENT_AUTO",date,[{...calfStep,where:{nutrav:calf.nutrav}},motherStep]);
 assert.equal(planWeaningCorrection(calf,mother,[short]).restoreMother,false);
 const late=rec("late","SEVRAGE_TARISSEMENT_AUTO",new Date("2026-11-12"),[calfStep,motherStep]);
 assert.equal(planWeaningCorrection(calf,mother,[late]).restoreMother,false);
});
test("un tarissement automatique d'un autre veau ne peut pas être annulé à tort",()=>{
 const other=rec("other","SEVRAGE_TARISSEMENT_AUTO",new Date("2026-10-13"),[{...calfStep,where:{id:"calf-B"}},motherStep]);
 assert.equal(planWeaningCorrection(calf,mother,[original,other]).restoreMother,false);
});
test("les journaux mixtes ne sont pas marqués comme intégralement annulés",()=>{
 const mixed=rec("mixed","SEVRAGE",date,[{...calfStep,data:{...calfStep.data,categorie:"VELLE"}}]);
 assert.equal(planWeaningCorrection(calf,mother,[mixed]).originalLogId,null);
});
