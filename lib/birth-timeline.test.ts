import test from "node:test";
import assert from "node:assert/strict";
import { detailNaissanceFrise } from "./birth-timeline.ts";
const normal={id:"birth",qualificatif:"NORMAL",sousType:"SEULE",notes:null,jumeaux:false,nombreVeaux:1};
test("reprend les conditions normales et assistées",()=>{
 assert.equal(detailNaissanceFrise([normal]),"Vêlage normal · Vache seule");
 assert.equal(detailNaissanceFrise([{...normal,sousType:"ASSISTEE"}]),"Vêlage normal · Assistée");
});
test("vêlage difficile et précisions enregistrées, même pour jumeaux",()=>{
 const v={...normal,qualificatif:"DIFFICILE",sousType:"MAUVAIS_POSITIONNEMENT",notes:"  Intervention nécessaire  ",jumeaux:true,nombreVeaux:2};
 assert.equal(detailNaissanceFrise([v,v]),"Vêlage difficile · Mauvais positionnement · Naissance multiple · Intervention nécessaire");
});
test("ne rien inventer pour les archives inconnues, liens absents ou contradictoires",()=>{
 assert.equal(detailNaissanceFrise([null]),undefined);
 assert.equal(detailNaissanceFrise([normal,{...normal,id:"autre"}]),undefined);
 assert.equal(detailNaissanceFrise([{...normal,qualificatif:"INCONNU",sousType:null,notes:"Historique Synel · date déclarée 2020-01-01"}]),undefined);
});
test("ne pas attribuer le mort-né d'un vêlage à un veau vivant",()=>{
 assert.equal(detailNaissanceFrise([{...normal,qualificatif:"MORT_NEE",sousType:null}]),"Vêlage avec mort-né");
});
