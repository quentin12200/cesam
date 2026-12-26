import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controlerTracesPrevelage, controlerEcheancesVaccinales, reunirAlertesVaccinales } from './vaccine-safety.ts';
import { construireGrilleVaccinale, type AnimalGrille, type ProtocoleGrille } from './vaccine-grid.ts';
const now=new Date('2026-12-26T12:00:00Z');
const animal=(x:Partial<AnimalGrille>={}):AnimalGrille=>({id:'m1',nutrav:'5717',nom:'Paluche',sexe:'F',danaisIso:'2019-10-01',categorie:'VACHE',nombreVelages:5,groupeNom:null,gestationId:'g26',dateSaillieCouranteIso:'2026-03-16T12:00:00Z',dateVelagePrevueIso:'2026-12-26T12:00:00Z',actes:[],...x});
const protocole=(nom:string):ProtocoleGrille=>({id:nom,nom,label:nom,ageMinJours:0,ageMaxJours:null,categoriesJson:'["VACHE","GENISSE"]',sexeCible:'F',gestante:true,rangVelageMin:null,rangVelageMax:null,lotCible:null,etapes:[{id:nom+'-dose',label:'Dose',ordre:1,cycle:'INITIAL',reference:'VELAGE',debutValeur:90,debutUnite:'JOUR',debutPosition:'AVANT',finValeur:21,finUnite:'JOUR',finPosition:'AVANT',dateFixe:null,recurrenceMois:null,obligatoire:true,medicamentId:nom,medicamentNom:nom,medicaments:[{medicament:{id:nom,nom}}]}]});
const ps=[protocole('ROTAVEC CORONA'),protocole('BOVILIS CRYPTIUM')];
const acte=(nom:string,date:string)=>({date:new Date(date),vaccin:nom,medicamentId:nom,protocoleId:nom,etapeProtocoleId:nom+'-dose',gestationId:'g26',statut:'FAIT'});
test('Paluche: old historic trace cannot hide absence for the current pregnancy or after calving',()=>{
  const a=animal({actes:[acte('ROTAVEC CORONA','2025-11-20T12:00:00Z'),acte('BOVILIS CRYPTIUM','2025-11-08T12:00:00Z')]});
  const pending=controlerTracesPrevelage([a],ps,new Map(),now);assert.equal(pending.length,2);assert.ok(pending.every(x=>x.motif==='RETARD'&&x.limite==='2026-12-05'));
  const calved={...a,gestationId:null,dateVelagePrevueIso:null};
  const closed=controlerTracesPrevelage([calved],ps,new Map([[a.id,[{date:now,gestation:{id:'g26',dateVelagePrevue:now,saillie:{date:new Date('2026-03-16')}}}]]]),now);
  assert.equal(closed.length,2);assert.ok(closed.every(x=>x.motif==='VELAGE_SANS_TRACE'&&x.velage==='2026-12-26'));
  assert.equal(controlerTracesPrevelage([calved],ps,new Map([[a.id,[{date:now,gestation:null}]]]),new Date('2027-06-01')).length,2,'a completed pregnancy cannot age out of this audit');
});
test('recorded dates in the configured window only are evidence, not clinical protection',()=>{
  const a=animal({actes:[acte('ROTAVEC CORONA','2026-10-24T12:00:00Z'),acte('BOVILIS CRYPTIUM','2026-10-24T12:00:00Z')]});
  assert.equal(controlerTracesPrevelage([a],ps,new Map(),now).length,0);
  const late=animal({actes:[acte('ROTAVEC CORONA','2026-12-10T12:00:00Z')]});
  assert.equal(controlerTracesPrevelage([late],ps,new Map(),now).find(x=>x.vaccin==='Rotavec')?.motif,'HORS_FENETRE');
  assert.ok(controlerTracesPrevelage([animal({dateVelagePrevueIso:'2027-06-01T12:00:00Z'})],ps,new Map(),now).every(x=>x.motif==='A_PREVOIR'&&x.debut==='2027-03-03'));
});
test('general overdue and independent pre-calving alerts merge by animal and vaccine',()=>{
  const a=animal();const grille=construireGrilleVaccinale([a],ps,[],now);
  const generic=controlerEcheancesVaccinales(grille,now);assert.equal(generic.length,2);
  const total=reunirAlertesVaccinales(controlerTracesPrevelage([a],ps,new Map(),now),generic);assert.equal(total.length,2);
});

test('all window statuses stay in the dashboard focus (including an overdue initial injection)',async()=>{
 const {resumerVaccinsAccueil}=await import('./vaccine-home-summary.ts');
 const actions=[{cle:'a',animalId:'a',vaccin:'Rotavec',rappel:false,debut:-40,fin:-1},{cle:'b',animalId:'b',vaccin:'Rotavec',rappel:false,debut:-20,fin:2},{cle:'c',animalId:'c',vaccin:'Rotavec',rappel:false,debut:-20,fin:10}];
 const resume=resumerVaccinsAccueil(actions,'2026-12-26',{});
 assert.equal(resume[0].type,'RAPPEL_RETARD');assert.equal(resume[0].nombre,1);assert.equal(resume[1].type,'FIN_PROCHE');
});
