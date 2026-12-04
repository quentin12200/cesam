import assert from "node:assert/strict";
import test from "node:test";
import { loginReturnPath } from "./login-return.ts";

test("la connexion ramène au formulaire précis, paramètres compris", () => {
  assert.equal(loginReturnPath("/finances?nouvelle=groupe&annee=2026"), "/finances?nouvelle=groupe&annee=2026");
  assert.equal(loginReturnPath("/finances?q=prix%20commun#liste"), "/finances?q=prix%20commun#liste");
});

test("la connexion ignore les destinations qui ne sont pas des chemins CESAM", () => {
  for (const value of [null, "", "https://example.com", "//example.com", "/\\example.com", "/  a"]) {
    assert.equal(loginReturnPath(value), "/");
  }
});
