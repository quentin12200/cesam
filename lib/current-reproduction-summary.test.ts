import test from "node:test";
import assert from "node:assert/strict";
import { getCurrentReproductionSummary } from "./current-reproduction-summary.ts";

const NOW = new Date("2026-08-28T12:00:00.000Z");

test("retrouve une échographie réalisée sans saillie et ne lui invente pas de résultat", () => {
  const summary = getCurrentReproductionSummary([], new Date("2026-04-08T12:00:00Z"), NOW, [
    { etat: "REALISEE", clotureeAt: new Date("2026-07-12T12:00:00Z") },
    { etat: "ANNULEE", clotureeAt: new Date("2026-08-12T12:00:00Z") },
  ]);
  assert.equal(summary.lastEcho?.date.toISOString(), "2026-07-12T12:00:00.000Z");
  assert.equal(summary.lastEcho?.result, null);
});

test("une demande réalisée avant le vêlage ne décrit pas le nouveau cycle", () => {
  const summary = getCurrentReproductionSummary([], new Date("2026-04-08T12:00:00Z"), NOW, [
    { etat: "REALISEE", clotureeAt: new Date("2026-03-12T12:00:00Z") },
    { etat: "A_FAIRE", clotureeAt: null },
  ]);
  assert.equal(summary.lastEcho, null);
});

test("garde le résultat connu quand la demande et la gestation datent du même examen", () => {
  const echoDate = new Date("2026-07-12T12:00:00Z");
  const summary = getCurrentReproductionSummary([
    { id: "attempt", type: "IA", date: new Date("2026-06-12T12:00:00Z"), gestation: { dateEcho: echoDate, resultatEcho: "VIDE" } },
  ], new Date("2026-04-08T12:00:00Z"), NOW, [{ etat: "REALISEE", clotureeAt: echoDate }]);
  assert.equal(summary.lastEcho?.result, "VIDE");
});

test("une écho postérieure au vêlage reste visible même rattachée à une tentative ancienne", () => {
  const summary = getCurrentReproductionSummary([
    { id: "attempt", type: "IA", date: new Date("2026-03-01T12:00:00Z"), gestation: { dateEcho: new Date("2026-07-12T12:00:00Z"), resultatEcho: "VIDE" } },
  ], new Date("2026-04-08T12:00:00Z"), NOW);
  assert.equal(summary.lastEcho?.result, "VIDE");
  assert.equal(summary.lastAttempt, null);
});

test("résume le dernier vêlage et calcule le nombre de jours écoulés", () => {
  const summary = getCurrentReproductionSummary([], new Date("2026-04-08T12:00:00.000Z"), NOW);

  assert.equal(summary.lastCalving?.toISOString(), "2026-04-08T12:00:00.000Z");
  assert.equal(summary.daysSinceLastCalving, 142);
  assert.equal(summary.lastEcho, null);
});

test("indique qu'aucune échographie n'existe depuis le dernier vêlage", () => {
  const summary = getCurrentReproductionSummary(
    [{ id: "attempt-1", date: new Date("2026-07-12T12:00:00.000Z"), type: "IA", gestation: null }],
    new Date("2026-05-24T12:00:00.000Z"),
    NOW,
  );

  assert.equal(summary.lastEcho, null);
  assert.equal(summary.lastAttempt?.type, "IA");
  assert.equal(summary.lastAttempt?.daysSince, 47);
});

test("retient la dernière échographie négative du cycle avec sa date", () => {
  const summary = getCurrentReproductionSummary(
    [{
      id: "attempt-1",
      date: new Date("2026-05-20T12:00:00.000Z"),
      type: "NATURELLE",
      gestation: { dateEcho: new Date("2026-06-12T12:00:00.000Z"), resultatEcho: "VIDE" },
    }],
    new Date("2026-04-08T12:00:00.000Z"),
    NOW,
  );

  assert.equal(summary.lastEcho?.result, "VIDE");
  assert.equal(summary.lastEcho?.date.toISOString(), "2026-06-12T12:00:00.000Z");
});

test("ignore une échographie antérieure au dernier vêlage", () => {
  const summary = getCurrentReproductionSummary(
    [{
      id: "old-attempt",
      date: new Date("2026-02-01T12:00:00.000Z"),
      type: "NATURELLE",
      gestation: { dateEcho: new Date("2026-03-01T12:00:00.000Z"), resultatEcho: "PLEINE" },
    }],
    new Date("2026-04-08T12:00:00.000Z"),
    NOW,
  );

  assert.equal(summary.lastEcho, null);
  assert.equal(summary.lastAttempt, null);
});

test("distingue la dernière échographie de la nouvelle tentative", () => {
  const summary = getCurrentReproductionSummary(
    [
      { id: "new-attempt", date: new Date("2026-07-21T12:00:00.000Z"), type: "IA", gestation: null },
      {
        id: "echoed-attempt",
        date: new Date("2026-05-20T12:00:00.000Z"),
        type: "NATURELLE",
        gestation: { dateEcho: new Date("2026-06-12T12:00:00.000Z"), resultatEcho: "VIDE" },
      },
    ],
    new Date("2026-04-08T12:00:00.000Z"),
    NOW,
  );

  assert.equal(summary.lastEcho?.date.toISOString(), "2026-06-12T12:00:00.000Z");
  assert.equal(summary.lastAttempt?.id, "new-attempt");
  assert.equal(summary.lastAttempt?.daysSince, 38);
});
