import { test } from "node:test";
import assert from "node:assert/strict";
import { bullNumbers, bullPickerMatches } from "./bull-picker.ts";
import { bovineBreedMatches, exactBovineBreedCode } from "./bovine-breed-codes.ts";

test("filtre nom lettre par lettre et garde les accents optionnels", () => {
  const bulls = [
    { nopere: "HÂRO", nupere: "FR1400008716", traper: null },
    { nopere: "Héros", nupere: "FR1400008717", traper: "0007" },
    { nopere: "Pirate", nupere: "A_COMPLETER_factice", traper: "9010" },
  ];
  assert.deepEqual(bulls.filter(b => bullPickerMatches(b, "H")).map(b => b.nopere), ["HÂRO", "Héros"]);
  assert.deepEqual(bulls.filter(b => bullPickerMatches(b, "ha")).map(b => b.nopere), ["HÂRO"]);
  assert.deepEqual(bulls.filter(b => bullPickerMatches(b, "p")).map(b => b.nopere), ["Pirate"]);
  assert.deepEqual(bulls.filter(b => bullPickerMatches(b, "est")).map(b => b.nopere), []);
});

test("distingue n° national, n° de travail et identifiant provisoire", () => {
  const numbered = { nopere: null, nupere: "FR1400008716", traper: null };
  assert(bullPickerMatches(numbered, "FR 14"));
  assert(bullPickerMatches(numbered, "14 000"));
  assert(bullPickerMatches(numbered, "8716"));
  const workOnly = { nopere: "Pirate", nupere: "A_COMPLETER_factice", traper: "0033" };
  assert(bullPickerMatches(workOnly, "00"));
  assert(!bullPickerMatches(workOnly, "A_COMPLETER"));
  assert.deepEqual(bullNumbers(workOnly), { number: null, work: "0033" });
  assert.deepEqual(bullNumbers(numbered), { number: "FR1400008716", work: null });
});

test("suggère les races par code ou nom (sans accepter un fragment comme code)", () => {
  assert.deepEqual(bovineBreedMatches("79"), [["79", "Blonde d’Aquitaine"]]);
  assert.equal(exactBovineBreedCode("blonde d'aquitaine"), "79");
  assert.equal(exactBovineBreedCode("Hérens"), "82");
  assert.equal(exactBovineBreedCode("blon"), null);
  assert.equal(exactBovineBreedCode("00"), null);
});
