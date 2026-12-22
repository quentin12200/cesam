import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const form = readFileSync(new URL("../app/sanitaire/nouvel-evenement/TraitementDraftRow.tsx", import.meta.url), "utf8");
test("selecting a medicine pre-fills only a fixed safe reference, not dosage per kg", () => {
  const selection = form.slice(form.indexOf("function draftAvecMedicament"), form.indexOf("export default function TraitementDraftRow"));
  assert.match(selection, /doseFixeParAnimal\(m\)/);
  assert.match(selection, /dose: doseFixe\?\.dose \?\? ""/);
  assert.doesNotMatch(selection, /String\(preconisation\.dose\)|String\(m\.dosagePourKg\)/);
});
test("reference guidance is displayed with status, base, route, duration and withdrawal", () => {
  for (const field of ["p.statut","p.doseBase","p.voie","p.dureeValeur","p.delaiAttenteViandeJ","p.delaiAttenteLaitTraites","delaiAttenteLaitJ"]) {
    assert.ok(form.includes(field), field);
  }
  assert.match(form,/Voir la fiche pharmacie/);
  assert.match(form,/Vérifie la quantité réellement administrée avant d’enregistrer/);
});

test("compact references retain warnings and collapsible details",()=>{
 assert.match(form,/<table className="w-full table-fixed/);
 assert.match(form,/<details>/);
 assert.match(form,/Délais d’attente et détails/);
 assert.match(form,/TOLFINE/);
 assert.match(form,/Substance active incohérente/);
 assert.doesNotMatch(form,/<details open/);
});

test("preset and planned event use the same fixed-dose selection, without overriding conflicting protocol",()=>{
 const preset=readFileSync(new URL("../app/sanitaire/nouvel-evenement/NouvelEvenementForm.tsx",import.meta.url),"utf8");
 assert.match(preset,/const draft = draftAvecMedicament\(first, m\)/);
 assert.match(preset,/if \(presetPlannedAction\) return \[draft, \.\.\.rest\]/);
 assert.match(preset,/dose: compatible \? draft\.dose : ""/);
});

test("planned and ordinary care share the same withdrawal values as the form",()=>{
 const preset=readFileSync(new URL("../app/sanitaire/nouvel-evenement/NouvelEvenementForm.tsx",import.meta.url),"utf8");
 assert.equal((preset.match(/\.\.\.delaisTraitementDraft\(d\)/g)||[]).length,2);
 assert.match(form,/MedicationWithdrawalSummary delais=\{resoudreDelaisMedicament\(draft\.medicament,draft\.voie\)\}/);
});
