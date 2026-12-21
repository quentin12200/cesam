import {test} from "node:test";
import assert from "node:assert/strict";
import {ageLabel,births,measure} from "./maternal-pjv.ts";

const date=(d:number)=>new Date(Date.UTC(2025,0,1+d));
const calf={id:"1",nutrav:"0101",sexbov:"M",danais:date(0),statut:"ACTIF",sortie:null,pesees:[{date:date(180),poids:300}]};
const sale={type:"ELEVAGE",categorieSortie:"VEAU",date:date(240),poidsVif:null,poidsVifVente:291};
test("une pesée et aucune déduction de naissance",()=>{
  assert.equal(measure(calf)?.pjv,300000/180);
  assert.equal(measure({...calf,pesees:[]})?.pjv,null);
  assert.equal(ageLabel(300),"9 mois 26 j");
});
test("la pesée brute prime sur le ticket et les pesées postérieures",()=>{
  const result=measure({...calf,sortie:sale,pesees:[{date:date(241),poids:320},{date:date(240),poids:300}]});
  assert.equal(result?.pjv,1250);
  assert.equal(result?.atSale,true);
});
test("pesée ancienne distincte du poids de vente",()=>{
  const result=measure({...calf,sortie:sale});
  assert.equal(result?.atSale,false);
  assert.equal(result?.days,180);
  assert.equal(result?.age,240);
  assert.equal(measure({...calf,sortie:{...sale,type:"MORT"}}),null);
});
test("jumeaux, mort-né, avortement et IVV",()=>{
  const v={date:date(0),qualificatif:"NORMAL",sousType:"SEULE",nombreVeaux:1,jumeaux:false,veauxDetails:[]};
  const b=births([v,{...v,qualificatif:"AVORTEMENT",date:date(90)},{...v,date:date(370),jumeaux:true,qualificatif:"DIFFICILE",veauxDetails:[{statut:"MORT_NE"},{statut:"VIVANT"}]}]);
  assert.deepEqual([b.born,b.dead,b.ivv,b.easy,b.loss],[3,1,370,0.5,1/3]);
  assert.equal(births([v]).ivv,null);
});
