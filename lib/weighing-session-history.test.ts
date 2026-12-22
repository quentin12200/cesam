import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWeighingSessionHistoryWhere,
  normalizeWeighingHistoryDate,
  weighingHistoryDayRange,
  weighingHistoryDay,
  calculateWeighingSessionIndicators,
  isHistorySessionReadOnly,
  parseHistoryPriceGroups,
  sortWeighingSessionsNewestFirst,
  statusLabel,
  WEIGHING_SESSION_FILTERS,
} from "./weighing-session-history.ts";

test("calcule effectifs, sexes, poids moyen et GMQ moyen", () => {
  const result = calculateWeighingSessionIndicators([
    { sexe: "M", poids: 463, gmq: 1.2 },
    { sexe: "M", poids: 457, gmq: null },
    { sexe: "F", poids: 400, gmq: 0.8 },
  ]);
  assert.deepEqual(result, {
    count: 3,
    males: 2,
    females: 1,
    averageWeight: 440,
    averageGmq: 1,
  });
});

test("ouvre les séances terminées et abandonnées en lecture seule", () => {
  assert.equal(isHistorySessionReadOnly("ACTIVE"), false);
  assert.equal(isHistorySessionReadOnly("FINISHED"), true);
  assert.equal(isHistorySessionReadOnly("ABANDONED"), true);
});

test("restaure les groupes et tarifs de la simulation enregistrée", () => {
  const groups = parseHistoryPriceGroups({
    priceGroups: [{ id: "g1", sexe: "M", peseeIds: ["p1"], mode: "PER_KG", tarif: 5.2 }],
  });
  assert.deepEqual(groups, [{ id: "g1", sexe: "M", peseeIds: ["p1"], mode: "PER_KG", tarif: 5.2 }]);
});

test("trie les séances de la plus récente à la plus ancienne", () => {
  const sorted = sortWeighingSessionsNewestFirst([
    { id: "old", startedAt: "2026-07-01T08:00:00.000Z" },
    { id: "new", startedAt: "2026-08-01T08:00:00.000Z" },
  ]);
  assert.deepEqual(sorted.map((session) => session.id), ["new", "old"]);
});

test("propose uniquement les quatre filtres simples", () => {
  assert.deepEqual(WEIGHING_SESSION_FILTERS.map((filter) => filter.label), [
    "Toutes", "En cours", "Terminées", "Abandonnées",
  ]);
});

test("indique un GMQ indisponible sans référence fiable", () => {
  const result = calculateWeighingSessionIndicators([{ sexe: "F", poids: 341, gmq: null }]);
  assert.equal(result.averageWeight, 341);
  assert.equal(result.averageGmq, null);
});

test("affiche les trois statuts sans assimiler l’abandon à une suppression", () => {
  assert.equal(statusLabel("ACTIVE"), "En cours");
  assert.equal(statusLabel("FINISHED"), "Terminée");
  assert.equal(statusLabel("ABANDONED"), "Abandonnée");
});


test("la recherche conserve le statut et cible les identifiants ou nom de l’animal", () => {
  const where = buildWeighingSessionHistoryWhere({ status: "FINISHED", query: " 555 " });
  assert.equal(where.status, "FINISHED");
  assert.deepEqual(where.pesees, { some: { animal: { OR: [
    { nutrav: { contains: "555" } },
    { nobovi: { contains: "555" } },
    { nunati: { contains: "555" } },
    { numeroNational: { contains: "555" } },
  ] } } });
});

test("une pesée antidatée reste trouvable et le filtre animal porte sur la même pesée", () => {
  const where = buildWeighingSessionHistoryWhere({ date: "2026-12-19", query: "Belle" });
  const date = weighingHistoryDayRange("2026-12-19");
  assert.deepEqual(where.OR, [
    { startedAt: date, pesees: { some: { animal: { OR: [
      { nutrav: { contains: "Belle" } }, { nobovi: { contains: "Belle" } },
      { nunati: { contains: "Belle" } }, { numeroNational: { contains: "Belle" } },
    ] } } } },
    { pesees: { some: { date, animal: { OR: [
      { nutrav: { contains: "Belle" } }, { nobovi: { contains: "Belle" } },
      { nunati: { contains: "Belle" } }, { numeroNational: { contains: "Belle" } },
    ] } } } },
  ]);
});

test("les jours parisiens gèrent la date civile et les changements d’heure", () => {
  assert.equal(weighingHistoryDay(new Date("2026-12-18T23:30:00Z")), "2026-12-19");
  assert.deepEqual(weighingHistoryDayRange("2026-03-29"), {
    gte: new Date("2026-03-28T23:00:00Z"), lt: new Date("2026-03-29T22:00:00Z"),
  });
  assert.deepEqual(weighingHistoryDayRange("2026-10-25"), {
    gte: new Date("2026-10-24T22:00:00Z"), lt: new Date("2026-10-25T23:00:00Z"),
  });
  assert.equal(normalizeWeighingHistoryDate("2026-02-31"), "");
  assert.equal(weighingHistoryDayRange("2026-02-31"), undefined);
});
