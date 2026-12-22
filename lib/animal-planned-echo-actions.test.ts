import test from "node:test";
import assert from "node:assert/strict";
import { plannedEchoTerrainActions } from "./animal-planned-echo-actions.ts";

const event = (id: string, type: string, date: string, categorie = "ACTION_ECHO", resolu = false) => ({
  id, type, date: new Date(date), categorie, resolu,
});

test("l'échéance réelle d'une action planifiée s'affiche en retard, aujourd'hui ou à venir", () => {
  const list = plannedEchoTerrainActions([
    event("future", "Action personnalisée", "2026-12-24T00:00:00Z"),
    event("today", "Estrumate à prévoir", "2026-12-22T00:00:00Z"),
    event("past", "Métrabole à prévoir", "2026-12-21T00:00:00Z"),
    event("legacy", "À revérifier", "2026-12-22T23:30:00Z", "REPRODUCTION"), // 23 déc. à Paris
    event("done", "Bolus à prévoir", "2026-12-22T00:00:00Z", "ACTION_ECHO", true),
    event("observation", "Métrite", "2026-12-22T00:00:00Z", "REPRODUCTION"),
    event("other", "Estrumate à prévoir", "2026-12-22T00:00:00Z", "AUTRE"),
    event("today", "Estrumate à prévoir", "2026-12-22T00:00:00Z"),
  ], "2026-12-22");
  assert.deepEqual(list.map(({eventId, priority, detail}) => [eventId,priority,detail]), [
    ["past",0,"En retard · échéance du 21/12/2026"],
    ["today",1,"Aujourd’hui · 22/12/2026"],
    ["legacy",2,"Prévue le 23/12/2026"],
    ["future",2,"Prévue le 24/12/2026"],
  ]);
  assert.equal(list[1].key, "action-echo-today"); // Ne déclenche pas le badge de demande d'échographie.
});

test("les événements distincts restent distincts et les actions résolues ne remontent pas", () => {
  const a = event("a", "Estrumate a prevoir", "2026-12-22T00:00:00Z", "REPRODUCTION");
  const b = {...a, id: "b"};
  assert.deepEqual(plannedEchoTerrainActions([a,b,{...a,resolu:true}], "2026-12-22").map(e=>e.eventId), ["a","b"]);
});
