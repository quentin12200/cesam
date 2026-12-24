import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { empreinteSauvegarde } from "./synel-sauvegarde.mjs";

test("la copie identifie les changements dans chacune des trois tables", () => {
  const a = { animaux: [{ id: "a", danais: new Date("2020-01-01") }], velages: [{ id: "v" }], veauxVelage: [{ id: "c" }] };
  const hash = empreinteSauvegarde(a);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(empreinteSauvegarde(JSON.parse(JSON.stringify(a))), hash);
  for (const cle of Object.keys(a)) {
    const b = { ...a, [cle]: [...a[cle], { id: "nouveau" }] };
    assert.notEqual(empreinteSauvegarde(b), hash);
  }
});
test("l’export est authentifié, sans cache ; la copie est contrôlée avant les créations", () => {
  const route = readFileSync(new URL("../app/api/velages/import-synel/route.ts", import.meta.url), "utf8");
  const get = route.slice(route.indexOf("export async function GET"), route.indexOf("type LignesSynel"));
  assert.match(get, /getAuthorizedEmail/);
  assert.match(get, /private, no-store/);
  assert.doesNotMatch(get, /createMany|\.delete|\.update/);
  const i = route.indexOf("empreinteSauvegarde(await lireSauvegarde(tx)) !== sauvegarde");
  assert.ok(i > 0 && i < route.indexOf("tx.animal.createMany"));
});
