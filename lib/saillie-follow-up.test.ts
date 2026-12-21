import assert from "node:assert/strict";
import test from "node:test";
import { buildSaillieFollowUp } from "./saillie-follow-up.ts";

const now = new Date("2026-12-20T23:15:00Z");
const base = { nutrav: "1000", categorie: null as string | null, estGenisse: false, etat: "ROUGE", dernierVelage: "2026-09-10T00:00:00Z" as string | null, derniereSaillie: null as string | null, aEchographier: false };

test("sorts unrecorded post-calving breedings by delay, with Paris calendar dates and the configured threshold", () => {
  const view = buildSaillieFollowUp([
    { ...base, nutrav: "1002", dernierVelage: "2026-10-21T00:00:00Z" },
    { ...base, nutrav: "1001", dernierVelage: "2026-10-21T22:30:00Z" },
    base,
  ], now, 60);
  assert.deepEqual(view.late.map(({ animal, daysLate }) => [animal.nutrav, daysLate]), [["1000", 42], ["1002", 1]]);
});

test("separates heifers, missing dates, and contradictory data; excludes resting, pregnant or fattening cows", () => {
  const view = buildSaillieFollowUp([
    { ...base, nutrav: "1001", etat: "REPOS" },
    { ...base, nutrav: "1002", categorie: "A_ENGRAISSER" },
    { ...base, nutrav: "1003", categorie: "ENGRAISSEMENT" },
    { ...base, nutrav: "1004", etat: "VERT" },
    { ...base, nutrav: "1005", etat: "ROSE" },
    { ...base, nutrav: "1006", etat: "GRIS", derniereSaillie: "2026-11-15" },
    { ...base, nutrav: "1007", derniereSaillie: "2026-11-15" },
    { ...base, nutrav: "1008", aEchographier: true },
    { ...base, nutrav: "1009", dernierVelage: null, estGenisse: true },
    { ...base, nutrav: "1010", dernierVelage: null },
    { ...base, nutrav: "1011", dernierVelage: "2027-01-05" },
  ], now, 60);
  assert.deepEqual(view.late, []);
  assert.deepEqual(view.heifers.map((animal) => animal.nutrav), ["1009"]);
  assert.deepEqual(view.review.map(({ animal }) => animal.nutrav), ["1007", "1008", "1010", "1011"]);
});
