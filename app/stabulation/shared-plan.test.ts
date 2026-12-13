import test from "node:test";
import assert from "node:assert/strict";
import { readSnapshot, restoreHerd, snapshot } from "./shared-plan.ts";
import type { Plan, Project } from "./placements.ts";

const plan: Plan = { buildings: [{ id: "nord", name: "Nord", kind: "batiment", zones: [{ id: "box1", name: "Case 1", kind: "case", width: 1, height: 1, row: 1, column: 1, capacity: 6, bull: false, parent: "" }] }],
  animals: [{ id: "1234", databaseId: "cow1", kind: "Vache", age: "Âge privé", place: "box1" },
    { id: "5678", databaseId: "calf1", kind: "Veau", dam: "1234" }] };
const projects: Project[] = [{ id: "proj1", name: "Projet test", base: plan, moves: { "5678": { target: "box1", wean: true } } }];
test("sauvegarde du plan et projet, sans nom ni données individuelles inutiles", () => {
  const saved = readSnapshot(JSON.parse(JSON.stringify(snapshot(plan, projects))));
  assert.ok(saved);
  assert.equal(saved.plan.animals.length, 1);
  assert.equal(saved.plan.animals[0].place, "box1");
  assert.equal(saved.projects[0].base.animals.length, 2);
  assert.equal(saved.projects[0].moves["5678"].wean, true);
  assert.doesNotMatch(JSON.stringify(saved), /Âge privé/);
});
test("la reprise n'invente aucune vache et ne change pas les données du troupeau", () => {
  const saved = snapshot(plan, projects);
  const next = restoreHerd(saved.plan, [{ ...plan.animals[0], place: undefined }, { ...plan.animals[1], databaseId: "other" }]);
  assert.equal(next.animals[0].place, "box1");
  assert.equal(next.animals[0].age, "Âge privé");
  assert.equal(next.animals[1].place, undefined);
  assert.equal(restoreHerd(saved.plan, []).animals.length, 0);
});
test("refuse version inconnue, bâtiment sans structure et clé réservée", () => {
  const saved = snapshot(plan, projects);
  assert.equal(readSnapshot({ ...saved, version: 2 }), null);
  assert.equal(readSnapshot({ ...saved, plan: { ...saved.plan, buildings: [{}] } }), null);
  assert.equal(readSnapshot({ ...saved, projects: [{ ...projects[0], moves: JSON.parse('{"__proto__":{"target":"box1","wean":false}}') }] }), null);
});
