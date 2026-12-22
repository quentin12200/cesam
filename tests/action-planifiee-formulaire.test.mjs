import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("les deux raccourcis utilisent le formulaire lié à l'événement, avec l'origine",()=>{
 const fiche=read("app/troupeau/[nutrav]/FicheVacheTerrain.tsx");
 assert.match(fiche,/plannedCareHref\(evt.id, "#titre-frise"\)/);
 assert.match(fiche,/saisieHref: plannedMedicineEventIds.has\(action.eventId\) \? plannedCareHref\(action.eventId, "#actions-essentielles"\)/);
 const route=read("app/sanitaire/traitement-planifie/[id]/page.tsx");
 assert.match(route,/animalId=\{event.animal.id\}.*eventId=\{event.id\}.*medicamentId=\{medicine\?\.id\}/);
 assert.match(route,/!event.resolu/);
 const client=read("app/sanitaire/traitement-planifie/[id]/PlannedTreatmentClient.tsx");
 assert.match(client,/NouvelEvenementForm presetPlannedAction/);
 const form=read("app/sanitaire/nouvel-evenement/NouvelEvenementForm.tsx");
 assert.match(form,/draftAvecMedicament\(first, m\)/);
 assert.match(form,/evenementId:presetPlannedAction.eventId/);
 assert.match(form,/if \(!res.ok\)/);
});
test("l'action n'est close qu'après validation d'un traitement correspondant",()=>{
 const api=read("app/api/traitements/route.ts");
 assert.match(api,/completePlannedAction === true/);
 assert.match(api,/product\?\.id !== medicamentId/);
 assert.match(api,/dateDebut > todayParis/);
 assert.match(api,/\$transaction/);
 assert.match(api,/data:\{resolu:true,dateResolu:/);
 assert.match(api,/data:\{resolu:false,dateResolu:/);
});
