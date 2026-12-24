import test from "node:test";
import assert from "node:assert/strict";
import { classifySaleWeights } from "./sale-weight-quality.ts";
import { lireSortieAffichee } from "./animal-exit-display.ts";
import { measure } from "./maternal-pjv.ts";
const base={animalId:"a",date:new Date("2026-03-20"),type:"ELEVAGE",categorieSortie:"VEAU",sexeSortie:"F",modeVente:"VIF",poids:430,poidsVifVente:430,poidsVif:null,poidsCarcasse:null,acheteur:"Acheteur A",notes:"Poids payable après réfaction",animal:{sexbov:"F",danais:new Date("2025-03-20")}} as const;
test("poids identiques, même date, sexe et acheteur : lot possible",()=>{
  const results=classifySaleWeights([base,{...base,animalId:"b"},{...base,animalId:"c",poidsVifVente:431},{...base,animalId:"d",sexeSortie:"M"},{...base,animalId:"e",acheteur:"Autre acheteur"}]);
  assert.deepEqual([...results],[["a","lot_possible"],["b","lot_possible"]]);
});
test("confirmation explicite du poids et moyenne de lot connue",()=>{
  const results=classifySaleWeights([{...base,notes:"Poids individuel confirmé"},{...base,animalId:"b"},{...base,animalId:"c",notes:"Poids moyen de lot",poidsVifVente:460}]);
  assert.equal(results.has("a"),false);assert.equal(results.has("b"),false);assert.equal(results.get("c"),"lot_confirme");
});
test("l'âge et les kilos de vente restent visibles mais le PJV de lot disparaît",()=>{
  const animal={statut:"SORTI",sexbov:"F",danais:base.animal.danais,sortie:{...base,id:"sortie"}};
  const sortie=lireSortieAffichee(animal,"lot_possible");
  assert.equal(sortie?.poidsFinal?.kg,430);assert.equal(sortie?.poidsJourVieVente,undefined);assert.equal(sortie?.poidsLot,"lot_possible");
  assert.match(sortie?.detail??"",/Poids de lot possible/);
});
test("ancienne vue : n'utilise pas le poids moyen saisi, mais préserve une pesée indépendante réelle",()=>{
  const calf={id:"a",nutrav:"0001",sexbov:"F",danais:base.animal.danais,statut:"SORTI",batchWeight:true,pesees:[],sortie:{...base,poidsVif:430}};
  assert.equal(measure(calf)?.atSale,false);
  assert.equal(measure({...calf,pesees:[{date:base.date,poids:425}]})?.atSale,true);
});
