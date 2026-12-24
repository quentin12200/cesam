import test from 'node:test';
import assert from 'node:assert/strict';
import { lireLivreBovinsSynel, proposerArchivesLivreSynel, lireVelagesSynel, preparerVelagesSynel } from './velages-synel.mjs';

const HEAD=["numero_national","numero_travail","nom","sexe","date_naissance_synel","date_sortie_synel","statut_synel"];
const mother="FR1111222222", other="FR3333444444";
const id=(nat,work='0123',sex='F',birth='2001-01-02',exit='2011-06-05',status='sorti',name='MERE')=>[nat,work,name,sex,birth,exit,status];
const cal=(m=mother,d='2005-03-01',v='FR5555666666')=>({mere:m,date:d,veaux:[{national:v,mortNe:false,nom:null,sexe:'F'}]});
const ledger=(rows)=>lireLivreBovinsSynel([HEAD,...rows]);
const prep=(rows,animals=[],groups=[cal()],opt={})=>proposerArchivesLivreSynel(ledger(rows),animals,groups,opt);

test('identité séparée : date et numéro réels, ne suppose pas le suffixe',()=>{
  const p=prep([id(mother)]);assert.equal(p.propositions.length,1);assert.equal(p.propositions[0].nutrav,'0123');assert.equal(p.propositions[0].danais.toISOString().slice(0,10),'2001-01-02');
});
test('aucune modification d’une fiche existante même avec un autre numéro/date',()=>{
  const exist={id:'old',nunati:'FR 1111222222',nutrav:'0001',danais:new Date('2002-01-01')};
  const p=prep([id(mother)],[exist]);assert.equal(p.propositions.length,0);assert.equal(p.dejaPresents,1);assert.equal(exist.danais.toISOString().slice(0,10),'2002-01-01');
});
test('numéro de travail occupé même avec espaces',()=>{
  const p=prep([id(mother)],[{id:'current',nunati:'FR9999999999',nutrav:' 0123 '}]);assert.equal(p.propositions.length,0);assert.match(p.motifs.get(mother),/déjà utilisé/);
});
test('deux mères anciennes partagent le même numéro, aucune créée',()=>{
  const p=prep([id(mother),id(other)],[],[cal(),cal(other,'2006-01-01','FR7777888888')]);assert.equal(p.propositions.length,0);
});
test('actif, sexe incompatible, naissance inconnue, sortie antérieure et absence ne créent rien',()=>{
  for(const rows of [[id(mother,'0123','F','2001-01-02','','present')],[id(mother,'0123','M')],[id(mother,'0123','F','')],[id(mother,'0123','F','2001-01-02','2002-01-01')],[]]) assert.equal(prep(rows).propositions.length,0);
});
test('duplicate national invalidates both rows even if first valid',()=>{
  assert.equal(ledger([id(mother),id(mother,'4321')]).identites.size,0);
});
test('sorties uniquement hors mères, sans morts-nés',()=>{
  const p=prep([id(mother),id(other,'3333','M'),id('FR9999000000','','F','2004-01-01','2004-01-01','sorti','MORT NE')],[],[cal()],{seulementMeres:false});assert.equal(p.propositions.length,2);
});
test('une mère créée peut rattacher un vêlage sans écraser un jeune déjà saisi',()=>{
  const p=prep([id(mother)]);const young={id:'young',nunati:'FR5555666666',nutrav:'6666',danais:new Date('2005-03-02'),sexbov:'F',mereId:null};
  const lines=preparerVelagesSynel([cal()], [...p.propositions,young],[]);
  assert.equal(lines[0].etat,'a_ajouter');assert.equal(lines[0].dateRetenue,'2005-03-02');assert.equal(young.danais.toISOString().slice(0,10),'2005-03-02');
});
test('réexécution : fiche historique déjà créée non reproposée',()=>{
  const first=prep([id(mother)]).propositions[0];assert.equal(prep([id(mother)],[first]).propositions.length,0);
});
