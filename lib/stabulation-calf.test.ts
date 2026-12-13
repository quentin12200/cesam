import assert from "node:assert/strict";
import test from "node:test";
import { isStabulationCalf } from "./stabulation-calf.ts";

test("une velle présélectionnée reste un veau sur le plan quand elle est avec sa mère", () => {
  assert.equal(isStabulationCalf("PRESELECTION_GENISSE", true), true);
  assert.equal(isStabulationCalf("PRESELECTION_GENISSE", false), false);
});

test("la classification des autres animaux dans le plan est inchangée", () => {
  for (const withMother of [true, false]) {
    assert.equal(isStabulationCalf("VELLE", withMother), true);
    assert.equal(isStabulationCalf("VEAU_M", withMother), true);
    assert.equal(isStabulationCalf("PETITE_GENISSE", withMother), false);
    assert.equal(isStabulationCalf("VACHE", withMother), false);
  }
});
