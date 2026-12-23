import test from "node:test";
import assert from "node:assert/strict";
import { matchPlannedMedication, opensPlannedMedication, plannedMedicationHref, plannedMedicationName } from "./planned-action-medication.ts";
const meds = [{id:"estr",nom:"Estrumate solution injectable"},{id:"metr",nom:"Metrabol"},{id:"bol1",nom:"Bolus A"},{id:"bol2",nom:"Bolus B"}];
const event=(type:string,resolu=false,categorie="ACTION_ECHO")=>({id:"test-event",type,resolu,categorie});

test("reconnaît le produit exact ou un nom complet unique, sans inventer de dose",()=>{
  assert.equal(matchPlannedMedication("Estrumate à prévoir",meds)?.id,"estr");
  assert.equal(matchPlannedMedication("Métrabole à prévoir",meds)?.id,"metr");
  assert.equal(matchPlannedMedication("Bolus à prévoir",meds),null);
  assert.equal(matchPlannedMedication("Estrumate à prévoir",[...meds,{id:"estr2",nom:"Estrumate autre formulation"}]),null);
  assert.equal(matchPlannedMedication("Estrum à prévoir",meds),null);
});
test("seules les actions médicamenteuses non résolues ouvrent le formulaire",()=>{
  assert.equal(opensPlannedMedication(event("Estrumate à prévoir"),meds),true);
  assert.equal(opensPlannedMedication(event("Estrumate à prévoir",true),meds),false);
  assert.equal(opensPlannedMedication(event("À revérifier"),meds),false);
  assert.equal(opensPlannedMedication(event("Estrumate à prévoir",false,"AUTRE"),meds),false);
  assert.equal(opensPlannedMedication(event("Bolus à prévoir"),meds),true);
  assert.equal(opensPlannedMedication(event("Estrumate à prévoir"),[]),true);
});
test("les variantes historiques sont une seule action de Métrabol",()=>{
  assert.equal(plannedMedicationName("Metrabol à prévoir"),plannedMedicationName("Métrabole à prévoir"));
  assert.equal(plannedMedicationName("Action à prévoir : Métrabole"),"metrabol");
  assert.notEqual(plannedMedicationName("Bolus à prévoir"),plannedMedicationName("Métrabole à prévoir"));
});
test("le raccourci conserve le lien avec l'action et son origine",()=>{
  const href=plannedMedicationHref("event-1","/troupeau/0555#titre-frise");
  const url=new URL(href,"https://cesam.local");
  assert.equal(url.pathname,"/sanitaire/traitement-planifie/event-1");
  assert.equal(url.searchParams.get("returnTo"),"/troupeau/0555#titre-frise");
});
