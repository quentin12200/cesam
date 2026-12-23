import test from "node:test";
import assert from "node:assert/strict";
import { projeterAgendaVaccins, diffAgendaVaccins, SOURCE_VACCINS } from "../lib/vaccine-calendar-projection.mjs";

function action(options={}) {
  return { animalId:"a1",nutrav:"6789",nom:null,medicamentId:"crypto",medicamentNom:"Bovilis Cryptium",protocoleId:"p1",etapeId:"e1",etapeLabel:"Primo 1",typeEtape:"INITIAL",statut:"PREVU",dateMin:"2027-01-03T00:00:00Z",dateMax:"2027-01-24T00:00:00Z",dateVelageReference:"2027-02-14T00:00:00Z",...options };
}
const actif=()=>({statut:"ACTIVE"});
const rotavec=(options={})=>action({medicamentId:"rota",medicamentNom:"Rotavec Corona",protocoleId:"p2",etapeId:"e2",...options});
const rappel=(options={})=>action({animalId:"b1",nutrav:"1001",medicamentId:"bg",medicamentNom:"Bovigrip",protocoleId:"p3",etapeId:"e3",etapeLabel:"Rappel",dateVelageReference:null,...options});

test("uniquement vraies fenêtres liées au vêlage et étapes de rappel",()=>{
  const rows=projeterAgendaVaccins([action(),rotavec(),rappel(),rappel({animalId:"b2",nutrav:"1002"}),action({medicamentId:"mhe",medicamentNom:"MHE",dateVelageReference:null}),action({medicamentNom:"Cryptium",dateVelageReference:null}),action({statut:"FAIT"})],actif);
  assert.equal(rows.length,2);
  assert.deepEqual(rows.map(e=>e.titre),["Rappel Bovigrip · 2 animaux","Limite Rotavec + Cryptium · 6789"]);
  assert.equal(rows[1].debut,"2027-01-24");
  assert.equal(rows[1].finExclusive,"2027-01-25");
  assert.match(rows[1].description,/J−21/);
  assert.match(rows[0].description,/1001, 1002/);
});
test("une modification du terme met à jour la limite et ne duplique pas",()=>{
  const ancienne=projeterAgendaVaccins([action(),rotavec()],actif);
  const nouvelles=projeterAgendaVaccins([action({dateMax:"2027-01-27T00:00:00Z",dateVelageReference:"2027-02-17T00:00:00Z"}),rotavec({dateMax:"2027-01-27T00:00:00Z",dateVelageReference:"2027-02-17T00:00:00Z"})],actif);
  assert.equal(ancienne[0].cle,nouvelles[0].cle);
  const diff=diffAgendaVaccins(nouvelles,[{...ancienne[0],id:"g1"}],true);
  assert.equal(diff.creer.length,0);
  assert.equal(diff.modifier.length,1);
  assert.equal(diff.modifier[0].id,"g1");
  assert.equal(diff.modifier[0].debut,"2027-01-27");
  assert.equal(diff.supprimer.length,0);
});
test("annulée et vaccin fait : retire seulement les rappels devenus obsolètes",()=>{
  const anciennes=projeterAgendaVaccins([action(),rotavec()],actif);
  const restantes=projeterAgendaVaccins([action(),rotavec()],a=>a.medicamentId==="crypto"?{statut:"ANNULEE"}:actif());
  assert.equal(restantes[0].titre,"Limite Rotavec · 6789");
  assert.equal(restantes[0].cle,anciennes[0].cle);
  const diff=diffAgendaVaccins([],[{...anciennes[0],id:"g1"},{...anciennes[0],source:"manuel",id:"autre"}],true);
  assert.deepEqual(diff.supprimer,["g1"]);
});
test("report sur un rappel mais jamais déplacement de la date limite",()=>{
  const rows=projeterAgendaVaccins([rappel(),action({etapeLabel:"Rappel",typeEtape:"ENTRETIEN"})],()=>({statut:"REPORTEE",jusquAu:"2027-01-12"}));
  assert.equal(rows.find(e=>e.titre.startsWith("Rappel Bovigrip")).debut,"2027-01-12");
  assert.equal(rows.find(e=>e.titre.startsWith("Limite")).debut,"2027-01-24");
});
test("rappels d'entretien et primo 2, pas double événement le même jour",()=>{
  const rows=projeterAgendaVaccins([rappel({etapeLabel:"Primo 2"}),rappel({animalId:"b2",nutrav:"1002",etapeLabel:"Primo 1"}),action({typeEtape:"ENTRETIEN",dateMin:"2027-01-24T00:00:00Z"})],actif);
  assert.equal(rows.length,2);
  assert.match(rows[0].titre,/1001/);
  assert.equal(rows[1].titre,"Limite Cryptium · 6789");
});
test("les jours Paris continuent à être exacts lors du passage à l'heure d'été",()=>{
  const rows=projeterAgendaVaccins([rappel({dateMin:"2027-03-27T23:30:00Z",dateMax:"2027-03-28T14:00:00Z"})],actif);
  assert.equal(rows[0].debut,"2027-03-28");
  assert.equal(rows[0].finExclusive,"2027-03-29");
});
test("instantané incomplet ou décision indéterminée : aucune mise à jour destructive",()=>{
  const rows=projeterAgendaVaccins([action()],actif);
  assert.throws(()=>projeterAgendaVaccins([action()]),/Décisions/);
  assert.throws(()=>projeterAgendaVaccins([action()],()=>undefined),/Décision/);
  assert.throws(()=>diffAgendaVaccins([],rows,false),/Instantané/);
  assert.deepEqual(diffAgendaVaccins(rows,[{...rows[0],id:"x"}],true),{creer:[],modifier:[],supprimer:[]});
  assert.deepEqual(diffAgendaVaccins(rows,[{...rows[0],id:"x"},{...rows[0],id:"y"},{...rows[0],source:"autre",id:"z"}],true).supprimer,["y"]);
  assert.equal(rows[0].source,SOURCE_VACCINS);
});
