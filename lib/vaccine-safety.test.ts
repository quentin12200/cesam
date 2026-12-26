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

test('le libellé ancien CRYPTO | ROTAVEC ne renomme pas le médicament réel Cryptium',()=>{
  const cryptium = {...protocole('BOVILIS CRYPTIUM'), nom:'CRYPTO | ROTAVEC', label:'CRYPTO | ROTAVEC'};
  const distincts = [protocole('ROTAVEC CORONA'), cryptium];
  const overdue = controlerTracesPrevelage([animal()], distincts, new Map(), now);
  assert.deepEqual(overdue.map(x=>x.vaccin).sort(), ['Cryptium','Rotavec']);
  assert.ok(overdue.every(x=>x.motif==='RETARD'));
  const future = animal({dateVelagePrevueIso:'2027-06-01T12:00:00Z'});
  const prevues = controlerTracesPrevelage([future], distincts, new Map(), now);
  assert.deepEqual(prevues.map(x=>x.vaccin).sort(), ['Cryptium','Rotavec']);
  assert.ok(prevues.every(x=>x.motif==='A_PREVOIR'));
  // Le numéro de médicament prime sur un ancien libellé contradictoire.
  const traceCrypto = animal({actes:[{...acte('BOVILIS CRYPTIUM','2026-10-24T12:00:00Z'),vaccin:'CRYPTO | ROTAVEC'}]});
  const manquante = controlerTracesPrevelage([traceCrypto],distincts,new Map(),now);
  assert.deepEqual(manquante.map(x=>x.vaccin),['Rotavec']);
});

test('un ancien protocole combiné contrôle chaque produit avec sa propre fenêtre réelle',()=>{
  const crypto = protocole('BOVILIS CRYPTIUM');
  const rota = protocole('ROTAVEC CORONA');
  const combine = {...crypto, nom:'CRYPTO | ROTAVEC',label:'CRYPTO | ROTAVEC',etapes:[
    {...crypto.etapes[0],debutValeur:80,finValeur:30},
    {...rota.etapes[0],debutValeur:90,finValeur:21},
  ]};
  const alerts = controlerTracesPrevelage([animal()], [combine], new Map(), now);
  assert.equal(alerts.find(x=>x.vaccin==='Cryptium')?.limite,'2026-11-26');
  assert.equal(alerts.find(x=>x.vaccin==='Rotavec')?.limite,'2026-12-05');
  const traceRotavec=animal({actes:[acte('ROTAVEC CORONA','2026-10-24T12:00:00Z')]});
  assert.deepEqual(controlerTracesPrevelage([traceRotavec],[combine],new Map(),now).map(x=>x.vaccin),['Cryptium']);
});

test('le questionnaire réel Cryptium ne subit pas la compatibilité Rotavec et ne fournit pas sa règle à un autre produit',()=>{
  const crypto = protocole('BOVILIS CRYPTIUM');
  const rota = protocole('ROTAVEC CORONA');
  const d=(valeur:number)=>({valeur,unite:'JOUR'});
  const cfg = {version:1,medicamentId:'BOVILIS CRYPTIUM',cible:{tousBovins:true,categories:[]},
    demarrage:{type:'DOSE_UNIQUE',etapeDoseId:crypto.etapes[0].id,preconisationId:'primo',calendrier:{type:'AVANT_VELAGE',debutAvant:d(90),finAvant:d(21)}},
    entretien:{actif:true,etapeId:'crypto-entretien',preconisationId:'entretien',calendrier:{type:'AVANT_VELAGE',debutAvant:d(80),finAvant:d(30)}}};
  const combine={...crypto,nom:'CRYPTO | ROTAVEC',label:'CRYPTO | ROTAVEC',configurationQuestionnaireJson:JSON.stringify(cfg),etapes:[
    crypto.etapes[0], {...crypto.etapes[0],id:'crypto-entretien',cycle:'ENTRETIEN' as const},rota.etapes[0],
  ]};
  const alerts=controlerTracesPrevelage([animal()], [combine], new Map(), now);
  assert.equal(alerts.find(x=>x.vaccin==='Cryptium')?.limite,'2026-11-26','la fenêtre entretien réelle Cryptium reste intacte');
  assert.equal(alerts.find(x=>x.vaccin==='Rotavec')?.limite,'2026-12-05','la règle Cryptium ne s’applique pas à Rotavec');
});

test('aucun médicament n’est inventé à partir du libellé combiné ou d’un libellé contredit par le médicament',()=>{
  const p=protocole('ROTAVEC CORONA');
  const sansMedicament={...p,etapes:[{...p.etapes[0],medicamentId:null,medicamentNom:null,medicaments:[]}]};
  assert.equal(controlerTracesPrevelage([animal()],[{...sansMedicament,nom:'CRYPTO | ROTAVEC',label:'CRYPTO | ROTAVEC'}],new Map(),now).length,0);
  assert.deepEqual(controlerTracesPrevelage([animal()],[sansMedicament],new Map(),now).map(x=>x.vaccin),['Rotavec']);
  const contradictoire={...p,etapes:[{...p.etapes[0],medicamentId:'autre',medicamentNom:'AUTRE MEDICAMENT',medicaments:[{medicament:{id:'autre',nom:'AUTRE MEDICAMENT'}}]}]};
  assert.equal(controlerTracesPrevelage([animal()],[contradictoire],new Map(),now).length,0);
});

test('an age threshold is not a closing window for MHE or Bovigrip',async()=>{
 const {resumerVaccinsAccueil}=await import('./vaccine-home-summary.ts');
 const actions=[{cle:'age',animalId:'a',vaccin:'MHE',rappel:false,debut:0,fin:0,sansDateLimite:true},{cle:'late',animalId:'b',vaccin:'MHE',rappel:false,debut:-5,fin:-5,sansDateLimite:true}];
 const resume=resumerVaccinsAccueil(actions,'2026-12-26',{});
 assert.deepEqual(resume.map(x=>x.type),['RAPPEL_RETARD','PRETS']);
 assert.ok(resume.every(x=>x.proches===0));
});
