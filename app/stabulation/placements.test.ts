import assert from "node:assert/strict";
import test from "node:test";
import {
  animalCategory, finishingInfo, animalsAwaitingDistribution, applyPlacements, bullsFirst, isAwaitingCalfMove, location, matchesAnimalSearch, prepareMovements, projectPlan, validatePlacements,
  type Animal, type Plan, type Project, type Zone,
} from "./placements.ts";

const zone: Zone = { id: "mother-box", name: "", kind: "case", width: 1, height: 1, row: 1, column: 1, capacity: 3, bull: false, parent: "" };
const mother: Animal = { id: "100", databaseId: "mother", kind: "Vache", place: zone.id };
const calf: Animal = { id: "101", databaseId: "calf", kind: "Veau", dam: mother.id, mother: mother.id, weaning: "aSevrer" };
const calfBox = { ...zone, id: "calf-box", kind: "veaux", parent: zone.id, capacity: 1 } as const;
const plan: Plan = {
  buildings: [{ id: "barn", name: "Stabulation", zones: [zone, calfBox, { ...zone, id: "other-box" }] }],
  animals: [mother, calf],
};
const moves = { [calf.id]: { target: calfBox.id, wean: true } };

test("un sevrage prévu dans le box attenant ne change pas la situation actuelle", () => {
  const project: Project = { id: "draft", name: "Janvier", base: plan, moves };
  const draft = projectPlan(project, plan);
  assert.equal(validatePlacements(plan, moves, project.base), undefined);
  assert.equal(plan.animals[1].weaning, "aSevrer");
  assert.equal(draft.animals[1].weaning, undefined);
  assert.equal(draft.animals[1].place, calfBox.id);
  assert.equal(isAwaitingCalfMove(draft.animals[1], draft), false);
});

test("un sevrage externe reste signalé auprès de la mère jusqu’au déplacement", () => {
  const weaned = { ...calf, mother: undefined, weaning: undefined };
  const live = { ...plan, animals: [mother, weaned] };
  assert.equal(location(weaned, live), mother.place);
  assert.equal(isAwaitingCalfMove(weaned, live), true);
  const moved = applyPlacements(live, { [calf.id]: { target: calfBox.id, wean: false } });
  assert.equal(location(moved.animals[1], moved), calfBox.id);
  assert.equal(isAwaitingCalfMove(moved.animals[1], moved), false);
});

test("le plan refuse un sevrage dans la case de la mère, un box plein et un adulte dans un box à veaux", () => {
  assert.match(validatePlacements(plan, { [calf.id]: { target: zone.id, wean: true } }) ?? "", /mère/);
  const full = { ...plan, animals: [...plan.animals, { ...calf, id: "102", mother: undefined, weaning: undefined, place: calfBox.id }] };
  assert.match(validatePlacements(full, moves) ?? "", /capacité/);
  assert.match(validatePlacements(plan, { [mother.id]: { target: calfBox.id, wean: false } }) ?? "", /veaux sevrés/);
});

test("appliquer un projet détecte un changement depuis la copie du plan", () => {
  const changed = { ...plan, animals: [{ ...mother, place: "other-box" }, calf] };
  assert.match(validatePlacements(changed, moves, plan) ?? "", /a changé/);
  const missing = { ...plan, animals: [mother] };
  assert.match(validatePlacements(missing, moves, plan) ?? "", /a changé/);
  const removedBox = { ...plan, buildings: [{ ...plan.buildings[0], zones: [zone] }] };
  assert.match(validatePlacements(removedBox, moves, plan) ?? "", /n’existe plus/);
});

test("un mouvement réel intervenu entre-temps dans un autre box est conservé", () => {
  const cow: Animal = { id: "200", databaseId: "cow", kind: "Vache", place: "other-box" };
  const live = { ...plan, animals: [...plan.animals, cow] };
  assert.equal(validatePlacements(live, moves, plan), undefined);
  assert.equal(applyPlacements(live, moves).animals[2].place, cow.place);
});

test("déposer un groupe sur le bâtiment garde ses animaux hors des cases et les veaux suivent leur mère", () => {
  const builder = plan.buildings[0];
  const cow: Animal = { id: "200", databaseId: "cow", kind: "Vache" };
  const live = { ...plan, animals: [...plan.animals, cow] };
  const group = prepareMovements(live, [mother.id, calf.id, cow.id], builder.id);
  assert.deepEqual(group, { [mother.id]: { target: builder.id, wean: false }, [cow.id]: { target: builder.id, wean: false } });
  assert.equal(validatePlacements(live, group, live), undefined);
  const staged = applyPlacements(live, group);
  assert.deepEqual(animalsAwaitingDistribution(staged, builder).map(item => item.id), [mother.id, calf.id, cow.id]);
  assert.equal(staged.animals[1].weaning, "aSevrer");
  const distribute = prepareMovements(staged, [mother.id, cow.id], "other-box");
  assert.equal(validatePlacements(staged, distribute), undefined);
  const distributed = applyPlacements(staged, distribute);
  assert.deepEqual(animalsAwaitingDistribution(distributed, builder), []);
  assert.equal(location(distributed.animals[1], distributed), "other-box");
});

test("une sélection de plusieurs veaux prépare une seule opération de sevrage pour le groupe", () => {
  const secondCalf = { ...calf, id: "102", databaseId: "calf-2" };
  const live = { ...plan, animals: [...plan.animals, secondCalf] };
  const batch = prepareMovements(live, [calf.id, secondCalf.id], "other-box");
  assert.deepEqual(Object.keys(batch), [calf.id, secondCalf.id]);
  assert.ok(Object.values(batch).every(move => move.wean));
  assert.equal(validatePlacements(live, batch), undefined);
  assert.match(validatePlacements(live, prepareMovements(live, [calf.id, secondCalf.id], calfBox.id)) ?? "", /capacité/);
  assert.equal(live.animals[1].weaning, "aSevrer");
});

test("la recherche du plan trouve un numéro partiel ou un nom sans accents ni casse", () => {
  const animal = { ...mother, id: "0095", name: "Mickéy" };
  assert.equal(matchesAnimalSearch(animal, " MICKEY "), true);
  assert.equal(matchesAnimalSearch(animal, "009"), true);
  assert.equal(matchesAnimalSearch(animal, "Minnie"), false);
  assert.equal(matchesAnimalSearch(mother, "Mickey"), false);
});

test("l’affichage met le taureau en tête sans réordonner les autres animaux", () => {
  const bull: Animal = { id: "300", databaseId: "bull", kind: "Taureau" };
  assert.deepEqual(bullsFirst([mother, calf, bull]).map(item => item.id), [bull.id, mother.id, calf.id]);
});

test("la destination engraissement est indépendante du diagnostic de gestation", () => {
  const now = new Date(2026, 11, 13);
  assert.notEqual(finishingInfo.A_ENGRAISSER.code, finishingInfo.ENGRAISSEMENT.code);
  for (const finishing of ["A_ENGRAISSER", "ENGRAISSEMENT"] as const) {
    const cow = { ...mother, finishing };
    assert.equal(animalCategory(cow, now), "confirmation");
    assert.equal(animalCategory({ ...cow, confirmedEmpty: true }, now), "vides");
    assert.equal(animalCategory({ ...cow, confirmedPregnant: true }, now), "gestantes");
    assert.equal(animalCategory({ ...cow, confirmedPregnant: true, due: "2026-12-30" }, now), "gestantes");
    assert.equal(animalCategory({ ...cow, confirmedPregnant: true, due: "2026-12-19" }, now), "imminentes");
    assert.equal(animalCategory({ ...cow, confirmedPregnant: true, due: "2026-12-12" }, now), "depassees");
  }
});
