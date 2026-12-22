import test from "node:test";
import assert from "node:assert/strict";
import { buildEchoHistoryDays, filterEchoHistoryDays, matchesEchoAnimal, isStandaloneEchoRequestOnDay } from "./echo-history.ts";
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
    { date: "2026-12-01", total: 1, pleines: 0, vides: 1, animals: [{number:"6",name:null,result:"VIDE"}] },
    { date: "2026-11-02", total: 2, pleines: 0, vides: 2, animals: [{number:"2",name:null,result:"VIDE"},{number:"5",name:null,result:"VIDE"}] },
    { date: "2026-10-01", total: 1, pleines: 1, vides: 0, animals: [{number:"1",name:null,result:"PLEINE"}] },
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

test("recherche par nom sans accent et par numéro, sur toutes les dates, sans changer le compte rendu", () => {
  const selected = {...animal("0555"), nobovi:"Étoile"};
  const other = {...animal("0777"), nobovi:"Marelle"};
  const days = buildEchoHistoryDays([
    {dateEcho:date("2026-12-01"),resultatEcho:"PLEINE",saillie:{animalId:selected.id,animal:selected}},
    {dateEcho:date("2026-12-01"),resultatEcho:"VIDE",saillie:{animalId:other.id,animal:other}},
    {dateEcho:date("2026-10-03"),resultatEcho:"VIDE",saillie:{animalId:other.id,animal:other}},
  ],[{clotureeAt:date("2026-09-01"),saillieId:null,animal:selected}]);
  for (const query of ["555", "  ETOILE "]) {
    const filtered=filterEchoHistoryDays(days,query);
    assert.deepEqual(filtered.map(day=>day.date),["2026-12-01","2026-09-01"]);
    assert.equal(filtered[0].total,2);
    assert.deepEqual(filtered[0].animals.filter(a=>matchesEchoAnimal(a,query)),[{number:"0555",name:"Étoile",result:"PLEINE"}]);
  }
  assert.equal(filterEchoHistoryDays(days,"introuvable").length,0);
  assert.deepEqual(filterEchoHistoryDays(days,""),days);
});
