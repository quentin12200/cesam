import test from "node:test";
import assert from "node:assert/strict";
import { cockpitEchoLabel, formatCockpitDuration } from "./cockpit-display.ts";

test("les durées basculent en mois dès 30 jours, sans calcul mental", () => {
  for (const [days, label] of [[0, "0 j"], [29, "29 j"], [30, "1 mois"], [31, "1 mois 1 j"], [60, "2 mois"], [152, "5 mois 2 j"]] as const) {
    assert.equal(formatCockpitDuration(days), label);
  }
  assert.equal(formatCockpitDuration(null), null);
});

test("l'absence de donnée ne prétend pas qu'aucune échographie n'a eu lieu", () => {
  assert.equal(cockpitEchoLabel(null, null), "Écho non renseignée");
  assert.equal(cockpitEchoLabel("2026-11-20T12:00:00Z", "VIDE"), "Vide · 20/11");
  assert.equal(cockpitEchoLabel("2026-11-20T12:00:00Z", "PLEINE"), "Pleine · 20/11");
  assert.equal(cockpitEchoLabel("2026-11-20T12:00:00Z", null), "Réalisée · 20/11");
});
