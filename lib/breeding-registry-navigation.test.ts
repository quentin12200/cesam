import test from "node:test";
import assert from "node:assert/strict";
import { breedingRegistryHref, breedingRegistryOrigin } from "./breeding-registry-navigation.ts";

test("depuis la frise, le retour persiste en affichant tout le troupeau", () => {
  const initial = breedingRegistryOrigin("9854", undefined);
  assert.equal(initial, "/troupeau/9854#titre-frise");
  const all = new URL(breedingRegistryHref(initial), "https://cesam.local");
  assert.equal(all.searchParams.get("animal"), null);
  const origin = breedingRegistryOrigin("", all.searchParams.get("returnTo"));
  assert.equal(origin, initial);
  const filtered = new URL(breedingRegistryHref(origin,{type:"IA",q:"9854",page:"2"}),"https://cesam.local");
  assert.equal(filtered.searchParams.get("returnTo"), initial);
  assert.equal(filtered.searchParams.get("type"), "IA");
  assert.equal(filtered.searchParams.get("q"), "9854");
  assert.equal(filtered.searchParams.get("page"), "2");
});
test("depuis la reproduction, pas de fausse origine et aucun retour externe", () => {
  assert.equal(breedingRegistryOrigin("", undefined), null);
  assert.equal(breedingRegistryHref(null), "/reproduction/registre");
  assert.equal(breedingRegistryOrigin("", "//outside.example/troupeau/9854"), null);
  assert.equal(breedingRegistryOrigin("", "https://outside.example/troupeau/9854"), null);
  assert.equal(breedingRegistryOrigin("", "/reproduction/registre"), null);
  assert.equal(breedingRegistryOrigin("0555", "/reproduction"), "/troupeau/0555#titre-frise");
});
