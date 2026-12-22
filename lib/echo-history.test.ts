import test from "node:test";
import assert from "node:assert/strict";
import { buildEchoHistoryDays, isStandaloneEchoRequestOnDay } from "./echo-history.ts";
import { buildEchoRecap } from "./echo-recap.ts";

const date = (day: string) => new Date(day + "T08:30:00Z");
const animal = (id: string, reproductionEtatManuel: string | null = null, modification: string | null = null) => ({
  id, nutrav: id, nobovi: null, reproductionEtatManuel, reproductionEtatModifieAt: modification ? date(modification) : null,
});

test("l'historique ne liste que les dates réelles, dans l'ordre décroissant", () => {
  const gestations = [
    { id: "g1", dateEcho: date("2026-10-01"), resultatEcho: "PLEINE", joursGestation: 40, saillie: { animalId: "1", animal: animal("1") } },
    { id: "g2", dateEcho: date("2026-11-02"), resultatEcho: "VIDE", joursGestation: null, saillie: { animalId: "2", animal: animal("2") } },
    { id: "g3", dateEcho: null, resultatEcho: "PLEINE", joursGestation: null, saillie: { animalId: "3", animal: animal("3") } },
    { id: "g4", dateEcho: date("2026-09-10"), resultatEcho: null, joursGestation: null, saillie: { animalId: "4", animal: animal("4") } },
  ];
  const requests = [
    { id: "r1", clotureeAt: date("2026-11-02"), saillieId: null, animal: animal("2") }, // doublon du résultat explicite
    { id: "r2", clotureeAt: date("2026-11-02"), saillieId: null, animal: animal("5") },
    { id: "r3", clotureeAt: date("2026-11-02"), saillieId: null, animal: animal("5") }, // doublon de demande
    { id: "r4", clotureeAt: date("2026-12-01"), saillieId: "s4", animal: animal("6", "ROUGE", "2026-12-01") },
    { id: "r5", clotureeAt: date("2026-09-09"), saillieId: "s5", animal: animal("7", "ROUGE", "2026-10-01") },
    { id: "r6", clotureeAt: date("2026-09-08"), saillieId: "s6", animal: animal("8", "VERT", "2026-09-08") },
  ];
  const days = buildEchoHistoryDays(gestations, requests);
  assert.deepEqual(days, [
    { date: "2026-12-01", total: 1, pleines: 0, vides: 1 },
    { date: "2026-11-02", total: 2, pleines: 0, vides: 2 },
    { date: "2026-10-01", total: 1, pleines: 1, vides: 0 },
  ]);
  for (const day of days) {
    const recap = buildEchoRecap(
      gestations.filter(g => g.dateEcho?.toISOString().slice(0, 10) === day.date && ["VIDE", "PLEINE"].includes(g.resultatEcho ?? "")),
      requests.filter(r => isStandaloneEchoRequestOnDay(r, day.date)),
    );
    assert.equal(day.total, recap.length);
    assert.equal(day.pleines, recap.filter(r => r.result === "PLEINE").length);
    assert.equal(day.vides, recap.filter(r => r.result === "VIDE").length);
  }
});

test("pas de dates artificielles si aucun résultat", () => {
  assert.deepEqual(buildEchoHistoryDays([], []), []);
});
