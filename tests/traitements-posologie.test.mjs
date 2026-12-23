import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const form = read("../app/sanitaire/nouvel-evenement/TraitementDraftRow.tsx");
const summary = read("../app/components/MedicationWithdrawalSummary.tsx");

test("la sélection du médicament utilise le filtre des doses fixes validées", () => {
  assert.match(form, /onChange\(draftAvecMedicament\(draft, m\)\)/);
  assert.match(form, /const doseFixe = doseFixeParAnimal\(m\)/);
  assert.match(form, /dose: doseFixe\?\.dose \?\? ""/);
  assert.match(form, /Vérifie la quantité réellement administrée avant d’enregistrer/);
});

test("la posologie et les délais retenus restent consultables", () => {
  for (const field of ["p.statut", "p.doseBase", "p.voie", "p.dureeValeur", "p.delaiAttenteViandeJ", "p.delaiAttenteLaitTraites"]) {
    assert.ok(form.includes(field), field);
  }
  assert.match(form, /<MedicationWithdrawalSummary delais=\{resoudreDelaisMedicament\(draft\.medicament,\s*draft\.voie\)\}/);
  assert.match(summary, /formatDelai\(delais\.viande\)/);
  assert.match(summary, /formatDelai\(delais\.lait\)/);
  assert.match(summary, /Pas de conversion automatique en jours/);
  assert.match(form, /Voir la fiche pharmacie/);
});

test("compact references retain warnings and collapsible details",()=>{
 assert.match(form,/<table className="w-full table-fixed/);
 assert.match(form,/<details>/);
 assert.match(form,/Délais d’attente et détails/);
 assert.match(form,/TOLFINE/);
 assert.match(form,/Substance active incohérente/);
 assert.doesNotMatch(form,/<details open/);
});
