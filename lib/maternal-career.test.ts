import test from "node:test";
import assert from "node:assert/strict";
import { ambiguousMaternalLinks, career, saleData, compareCalf, localPat210, type Product, type Mother } from "./maternal-career.ts";
const d=(n:number)=>new Date(Date.UTC(2020,0,1+n));
const calf:Product={id:"p",nunati:"FR0000000001",numeroNational:"FR0000000001",nutrav:"0001",nobovi:"Test",danais:d(0),sexbov:"M",statut:"SORTI",categorie:"VEAU_M",estGenisse:false,sevreFait:true,dateSevrage:d(200),
  pesees:[{date:d(240),poids:365}],sortie:{date:d(240),type:"ELEVAGE",categorieSortie:"VEAU",modeVente:"VIF",poids:365,poidsVifVente:354,poidsVif:null,poidsCarcasse:null,acheteur:"Acheteur test",prixDefinitifHT:1710.25,notes:"Poids payable après réfaction"}};
const v={id:"v",date:d(0),qualificatif:"DIFFICILE",sousType:null,nombreVeaux:2,jumeaux:true,notes:null,pereNom:null,veau:calf,veauxDetails:[{id:"d1",nunati:calf.nunati,nutrav:"0001",nom:null,sexe:"M",statut:"VIVANT",animal:calf},{id:"d2",nunati:"FR0000000002",nutrav:null,nom:null,sexe:"F",statut:"INCONNU",animal:null}]};
const mother:Mother={id:"m",nutrav:"1234",nobovi:"Mère test",danais:d(-1000),statut:"ACTIF",notes:null,race:"BLONDE_AQUITAINE",sortie:null,veaux:[calf],velagesVache:[v]};
test("poids final de vente avant dernière pesée et pas de poids carcasse dans le PJV",()=>{
  assert.equal(saleData(calf).liveSaleKg,354);
  assert.equal(saleData(calf).pjv,354000/240);
  const c={...calf,sortie:{...calf.sortie!,modeVente:"CARCASSE",type:"BOUCHERIE",poidsCarcasse:200}};
  assert.equal(saleData(c).saleWeight,200);assert.equal(saleData(c).pjv,null);
});
test("jumeaux, identités exactes, inconnus et ventes distinctes",()=>{
  const b=career(mother,d(1000));
  assert.equal(b.calvings.length,1); assert.equal(b.chosen.length,2);
  assert.equal(b.living,1); assert.equal(b.unknownBirth,1); assert.equal(b.deadAtBirth,0);
  assert.equal(b.kgKnown,354);assert.equal(b.kgPerYear,null);
  assert.equal(b.difficult,1);assert.equal(b.weaned,1);
});
test("annualisation seulement sur cohortes closes documentées, renouvellement identifié",()=>{
  const kept={...calf,id:"f",nunati:"FR0000000003",numeroNational:"FR0000000003",sexbov:"F",nutrav:"0003",statut:"ACTIF",estGenisse:true,categorie:"VACHE",sortie:null};
  const b=career({...mother,veaux:[calf,kept],velagesVache:[{...v,veauxDetails:[v.veauxDetails[0],{...v.veauxDetails[1],nunati:kept.nunati,animal:kept,statut:"VIVANT"}]}]},d(1000));
  assert.equal(b.kept,1);assert.ok(b.kgPerYear!==null&&b.kgPerYear>0);
});
test("aucune estimation PAT hors encadrement ; interpolation locale identifiée",()=>{
  assert.equal(localPat210(calf).pat210,null);
  const pat=localPat210({...calf,pesees:[{date:d(180),poids:260},{date:d(240),poids:320}]});
  assert.equal(pat.pat210,290);assert.equal(pat.patEstimated,true);
});
test("sexe, campagne, âge proche et au moins trois contemporains",()=>{
  const r=career(mother,d(1000)).measured[0];
  const peers=[{...r,key:"a",pjv:1000},{...r,key:"b",pjv:1100},{...r,key:"c",pjv:1200},{...r,key:"f",sex:"F",pjv:2000},{...r,key:"old",birth:d(-400)},{...r,key:"oldAge",saleAge:400}];
  assert.equal(compareCalf(r,peers).n,3);assert.equal(compareCalf(r,peers).ref,1100);assert.equal(compareCalf(r,peers.slice(0,2)).delta,null);
}); 

test("recettes HT définitives et poids payables séparés des pesées brutes",()=>{
  const b=career(mother,d(1000));
  assert.equal(b.priced.length,1);assert.equal(b.revenueHT,1710.25);
  assert.equal(b.payable.length,1);assert.equal(b.recorded.length,0);
  assert.equal(b.payable[0].liveSaleKg,354);
  const c={...calf,sortie:{...calf.sortie!,prixDefinitifHT:null,notes:null}};
  const m=career({...mother,veaux:[c],velagesVache:[{...v,veau:c,veauxDetails:[{...v.veauxDetails[0],animal:c},v.veauxDetails[1]]}]},d(1000));
  assert.equal(m.priced.length,0);assert.equal(m.revenueHT,null);
  assert.equal(m.payable.length,0);assert.equal(m.recorded.length,1);
});
test("pas de comparaison entre poids payables et autres poids saisis",()=>{
  const r=career(mother,d(1000)).measured[0];
  const peers=[{...r,key:"a",pjv:1000,saleBasis:"recorded" as const},{...r,key:"b",pjv:1100,saleBasis:"recorded" as const},{...r,key:"c",pjv:1200,saleBasis:"recorded" as const}];
  assert.equal(compareCalf(r,peers).delta,null);
  assert.equal(compareCalf({...r,saleBasis:"recorded"},peers).delta,null);
});

test("aucune recette attribuée à deux mères quand le lien est incertain",()=>{
  const rival={...mother,id:"m2"};
  const ambiguity=ambiguousMaternalLinks([mother,rival]);
  assert.equal(ambiguity.has(calf.id),true);
  assert.equal(career(mother,d(1000),"career",ambiguity).revenueHT,null);
  assert.equal(career(rival,d(1000),"career",ambiguity).measured.length,0);
  const known={...calf,mereId:mother.id};
  const verified={...mother,veaux:[known],velagesVache:[{...v,veau:known,veauxDetails:[{...v.veauxDetails[0],animal:known},v.veauxDetails[1]]}]};
  const wrong={...verified,id:"m2"};
  assert.equal(career(verified,d(1000)).revenueHT,1710.25);
  assert.equal(career(wrong,d(1000)).revenueHT,null);
});

test("moyenne de lot : montant et poids attribué conservés, mais pas de PJV ni kilos annuels individuels",()=>{
  const b=career(mother,d(1000),"career",new Set(),new Map([[calf.id,"lot_possible"]]));
  assert.equal(b.sold.length,1);assert.equal(b.lot.length,1);assert.equal(b.measured.length,0);
  assert.equal(b.revenueHT,1710.25);assert.equal(b.sold[0].liveSaleKg,354);
  assert.equal(b.sold[0].pjv,null);assert.equal(b.kgPerYear,null);
  assert.equal(compareCalf(b.sold[0],[]).delta,null);
});
