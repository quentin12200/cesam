import test from "node:test";
import assert from "node:assert/strict";
import { lireLotVentes, preparerVentes, donneesVente, type EtatVentes } from "./ventes-historiques.ts";
const calf={national:"FR1234567890",travail:"7890",nom:"TEST",sexe:"M",naissance:"2023-02-01",sortie:"2023-11-01",dateExcel:"",mere:"FR1234567777",categorie:"veau",poidsPayable:400,montant:1800,acheteur:"",debutEngraissement:"",annee:2023,ligne:7,attendu:"nouveau"};
const cow={...calf,national:"FR1234567777",travail:"7777",nom:"MERE",sexe:"F",naissance:"2018-01-01",sortie:"2024-02-01",dateExcel:"2024-02-01",mere:"",categorie:"vache",poidsPayable:490,montant:2500,debutEngraissement:"2023-11-01",annee:2024,attendu:"archive"};
const mother={id:"mere",nunati:cow.national,numeroNational:cow.national,nutrav:"7777",sexbov:"F",statut:"SORTI",danais:new Date(cow.naissance),mereId:null};
const state: EtatVentes={animaux:[mother],sorties:[],velages:[{id:"v",vacheId:"mere",date:new Date(calf.naissance),veauId:null}],veauxVelage:[{id:"d",nunati:calf.national,animalId:null,sexe:"M",statut:"INCONNU",velageId:"v"}]};
test("archive existante et veau à créer avec lien exact au détail",()=>{
 const plan=preparerVentes(lireLotVentes([cow,calf]),state);
 assert.equal(plan.actions.length,2);assert.equal(plan.ecarts.length,0);
 assert.equal(plan.actions.find(x=>x.ligne.national===calf.national)?.detailId,"d");
 assert.equal(plan.actions.find(x=>x.ligne.national===cow.national)?.aCreer,false);
 assert.equal(plan.actions.find(x=>x.ligne.national===calf.national)?.mereId,"mere");
});
test("poids payable et prix HT sans pesée brute",()=>{
 const [v]=lireLotVentes([calf]);const data=donneesVente(v,"animal");
 assert.equal(data.poidsVifVente,400);assert.equal(data.poidsCarcasse,null);assert.equal(data.prixDefinitifHT,1800);
 assert.equal(data.prixKgVif,4.5);assert(!("poidsVif" in data));assert.match(data.notes,/Poids payable après réfaction/);
 const [w]=lireLotVentes([cow]);assert.equal(donneesVente(w,"mere").poidsCarcasse,490);
});
test("refuse doublons et écarts de date avant plan",()=>{
 assert.throws(()=>lireLotVentes([calf,calf]));
 assert.throws(()=>lireLotVentes([{...calf,dateExcel:"2023-11-02"}]));
 assert.throws(()=>lireLotVentes([{...calf,mere:""}]));
});
test("numéro en conflit, animal actif, autre mère et décès non écrasés",()=>{
 const rows=lireLotVentes([calf,cow]);
 const blocked=preparerVentes(rows,{...state,animaux:[{...mother,statut:"ACTIF"},{...mother,id:"autre",nutrav:"7890",nunati:"FR0000127890",numeroNational:"FR0000127890"}]});
 assert.equal(blocked.actions.length,0);assert.equal(blocked.ecarts.length,2);
 const birthConflict=preparerVentes(lireLotVentes([calf]),{...state,veauxVelage:[{...state.veauxVelage[0],statut:"MORT_NE"}]});
 assert.equal(birthConflict.ecarts.length,1);
});
test("import idempotent : même vente reconnue, une autre sortie jamais écrasée",()=>{
 const [v]=lireLotVentes([cow]);const vente=donneesVente(v,"mere");
 assert.equal(preparerVentes([v],{...state,sorties:[vente]}).dejaPresents.length,1);
 const conflict=preparerVentes([v],{...state,sorties:[{...vente,id:"ancienne",prixDefinitifHT:400}]});
 assert.equal(conflict.ecarts.length,1);assert.equal(conflict.actions.length,0);
});

test("une vente d’archive conserve la généalogie existante, même sans fiche de la mère",()=>{
 const lot=lireLotVentes([{...cow,mere:"FR1234566666"}]);
 const plan=preparerVentes(lot,state);
 assert.equal(plan.actions.length,1);assert.equal(plan.actions[0].aCreer,false);
});

test("rapproche les anciennes ventes Excel sans les écraser",()=>{
 const ancienne={id:"excel-1",annee:2024,typeAnimal:"Vaches",typeVente:"carcasse",nutrav:"7777",sexe:"F",poidsVif:null,poidsCarc:490,total:2500,acheteur:"Marchand",date:new Date("2024-01-01")};
 const plan=preparerVentes(lireLotVentes([cow]),{...state,ventesHistoriques:[ancienne]});
 assert.equal(plan.actions.length,1);const a=plan.actions[0];assert.equal(a.ancienneVenteId,"excel-1");
 const data=donneesVente(a.ligne,a.animalId,a.ancienneVenteId,a.ancienAcheteur,a.ancienneDate);
 assert.match(data.notes,/Vente historique rapprochée \[excel-1\]/);assert.equal(data.acheteur,"Marchand");
 assert.equal(ancienne.total,2500);
 const conflict=preparerVentes(lireLotVentes([cow]),{...state,ventesHistoriques:[{...ancienne,typeVente:"vif"}]});
 assert.equal(conflict.actions.length,0);assert.equal(conflict.ecarts.length,1);
});
