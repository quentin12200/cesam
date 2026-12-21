import { test } from "node:test";
import assert from "node:assert/strict";
import { precisionsPassees, type NoteVelage } from "./notes-velage.ts";

test("retrouve les notes difficiles antérieures de la vache, de la plus récente à la plus ancienne", () => {
  const note = (id: string, date: string, notes: string | null, qualificatif = "DIFFICILE"): NoteVelage =>
    ({ id, date: date + "T00:00:00.000Z", notes, qualificatif });
  const a = note("a", "2024-01-02", "Version originale");
  const b = note("b", "2025-01-02", "Note récente");
  const velages = [a, note("c", "2024-02-20", "   "), b, note("d", "2023-02-20", "Normal", "NORMAL"),
    note("e", "2026-01-02", "En cours"), note("f", "2027-01-02", "Futur"), note("g", "2022-01-02", null)];
  assert.deepEqual(precisionsPassees(velages, "2026-01-02"), [b, a]);
  assert.equal(precisionsPassees([], "2026-01-02").length, 0);
});
