import test from "node:test";import assert from "node:assert/strict";import {auditReturnHref,fatherAuditEditHref,auditSuccessTarget,isFatherAuditReturnTo,AUDIT_PATH} from "./father-audit-navigation.ts";
test("retour et prochain père préservent les filtres",()=>{const origin=AUDIT_PATH+"?filtre=ambigu";const h=fatherAuditEditHref("a",origin,["a","b"]);const p=new URL(h,"https://cesam.local").searchParams;assert.equal(p.get("returnTo"),origin+"#filiation-a");assert.equal(p.get("successReturnTo"),origin+"#filiation-b");assert.equal(auditSuccessTarget(p.get("returnTo"),p.get("successReturnTo")),origin+"#filiation-b");});
test("fin de liste et retour aux éléments précédents",()=>{assert.equal(auditReturnHref(AUDIT_PATH,["a"],"a").successReturnTo,AUDIT_PATH+"#filiations-fin");assert.equal(auditReturnHref(AUDIT_PATH,["a","b"],"b").successReturnTo,AUDIT_PATH+"#filiation-a");});
test("refuse les destinations non autorisées",()=>{assert.equal(auditSuccessTarget(AUDIT_PATH,"//evil.example"),null);assert.equal(auditSuccessTarget(AUDIT_PATH,"/velage"),null);assert.equal(auditSuccessTarget(AUDIT_PATH+"?x=1",AUDIT_PATH+"?x=2#filiation-b"),null);});


test("seule une ligne du contrôle des pères active le retour dédié", () => {
  assert.equal(isFatherAuditReturnTo(AUDIT_PATH + "?filtre=ambigu#filiation-a"), true);
  assert.equal(isFatherAuditReturnTo(AUDIT_PATH), false);
  assert.equal(isFatherAuditReturnTo(AUDIT_PATH + "#filiations-fin"), false);
  assert.equal(isFatherAuditReturnTo("/velage#filiation-a"), false);
  assert.equal(isFatherAuditReturnTo("//example.com" + AUDIT_PATH + "#filiation-a"), false);
});
