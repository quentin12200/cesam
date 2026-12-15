import { test } from "node:test";
import assert from "node:assert/strict";
import { cleAnnulation, filtrerEcheances, lireAnnulations } from "./vaccine-dismissal";
import type { ActionAgenda } from "./vaccine-agenda";

const action: ActionAgenda = {
  animalId: "essai-1", nutrav: "1001", nom: "Essai", medicamentId: "vaccin-1",
  medicamentNom: "Vaccin essai", protocoleId: "p1", etapeId: "e1", etapeLabel: "Primo",
  typeEtape: "INITIAL", statut: "A_FAIRE", dateMin: "2026-04-08T00:00:00.000Z",
  dateMax: "2026-04-23T00:00:00.000Z", dateVelageReference: null,
};

test("une annulation vise une seule échéance sans suivre un autre animal, vaccin, cycle ou acte", () => {
  const autres = [
    { ...action, animalId: "essai-2" },
    { ...action, medicamentId: "vaccin-2" },
    { ...action, etapeId: "e2" },
    { ...action, dateMin: "2027-04-08T00:00:00.000Z", dateMax: "2027-04-23T00:00:00.000Z" },
    { ...action, dateVelageReference: "2026-05-01T00:00:00.000Z" },
  ];
  const annulations = lireAnnulations(JSON.stringify([cleAnnulation(action)]));
  const retard = { ...action, statut: "EN_RETARD" as const };
  assert.deepEqual(filtrerEcheances([action, retard, ...autres], annulations), autres);
  annulations.delete(cleAnnulation(action));
  assert.deepEqual(filtrerEcheances([action, ...autres], annulations), [action, ...autres]);
});

test("une préférence locale illisible ne masque aucune échéance", () => {
  for (const raw of ["{", '{"toute":true}', "[true,42]", null]) {
    assert.deepEqual(filtrerEcheances([action], lireAnnulations(raw)), [action]);
  }
});
