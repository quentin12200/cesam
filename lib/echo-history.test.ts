import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeEchoHistory } from "./echo-history.ts";
import { buildEchoRecap } from "./echo-recap.ts";

test("historique : regroupe par jour, mêmes résultats que le compte rendu, plus récent d’abord", () => {
  const first = new Date("2026-11-25T13:00:00Z");
  const latest = new Date("2026-12-01T23:59:59Z");
  const after = new Date("2026-12-02T00:00:00Z");
  const animal = (id: string, reproductionEtatManuel: string | null = null, reproductionEtatModifieAt: Date | null = null) =>
    ({ id, nutrav: id, nobovi: null, reproductionEtatManuel, reproductionEtatModifieAt });
  const a = animal("a"), b = animal("b"), c = animal("c", "ROUGE", latest), d = animal("d", "ROUGE", after);
  const gestations = [
    { id: "g1", dateEcho: latest, resultatEcho: "PLEINE", joursGestation: 45, saillie: { animalId: a.id, animal: a } },
    { id: "g2", dateEcho: first, resultatEcho: "VIDE", joursGestation: null, saillie: { animalId: a.id, animal: a } },
  ];
  const requests = [
    { id: "r1", clotureeAt: latest, saillieId: null, animal: a },
    { id: "r2", clotureeAt: latest, saillieId: null, animal: b },
    { id: "r3", clotureeAt: latest, saillieId: null, animal: b },
    { id: "r4", clotureeAt: latest, saillieId: "linked", animal: c },
    { id: "r5", clotureeAt: latest, saillieId: "linked", animal: d },
  ];
  const recap = buildEchoRecap([gestations[0]], requests.slice(0, 4));
  assert.deepEqual(summarizeEchoHistory(gestations, requests), [
    { date: "2026-12-01", total: recap.length, pleines: 1, vides: 2 },
    { date: "2026-11-25", total: 1, pleines: 0, vides: 1 },
  ]);
});

test("l’historique ne montre pas de jour sans résultat et limite le nombre de jours", () => {
  const records = Array.from({ length: 15 }, (_, i) => ({
    dateEcho: new Date(Date.UTC(2026, 10, i + 1)), resultatEcho: "PLEINE", saillie: { animalId: "a" },
  }));
  assert.equal(summarizeEchoHistory(records, []).length, 12);
  assert.equal(summarizeEchoHistory(records, [])[0].date, "2026-11-15");
  assert.deepEqual(summarizeEchoHistory([{ dateEcho: new Date(), resultatEcho: null, saillie: { animalId: "a" } }], []), []);
});
