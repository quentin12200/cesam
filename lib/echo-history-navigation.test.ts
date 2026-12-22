import { test } from "node:test";
import assert from "node:assert/strict";
import { echoHistoryHref, parseEchoHistoryPreset, selectEchoHistoryDay } from "./echo-history-navigation.ts";

test("le lien de la frise conserve le jour du compte rendu, le numéro exact et le retour", () => {
  const origin = "/troupeau/9854?onglet=identite&returnTo=%2Freproduction#titre-frise";
  const href = echoHistoryHref(new Date("2026-12-22T00:00:00.000Z"), "9854", origin);
  const url = new URL(href, "https://cesam.local");
  assert.equal(url.pathname, "/reproduction/echographies");
  assert.deepEqual(parseEchoHistoryPreset(url.searchParams.get("date"),url.searchParams.get("animal"),url.searchParams.get("returnTo")), {
    date: "2026-12-22", animal: "9854", returnTo: origin,
  });
});

test("une date exacte reste sélectionnée même si le compte rendu a disparu", () => {
  const dates = [{date:"2026-12-22"},{date:"2026-11-03"}];
  assert.equal(selectEchoHistoryDay(dates,"2026-06-02","2026-06-02"), "2026-06-02");
  assert.equal(selectEchoHistoryDay([], "2026-06-02","2026-06-02"),"2026-06-02");
  assert.equal(selectEchoHistoryDay(dates,null,null),"2026-12-22");
  assert.equal(selectEchoHistoryDay(dates,"2026-11-03","2026-06-02"),"2026-11-03");
  assert.equal(selectEchoHistoryDay(dates,"2026-06-02",null),"2026-12-22");
});

test("les paramètres invalides n'ouvrent ni date impossible ni retour externe", () => {
  assert.deepEqual(parseEchoHistoryPreset("2026-02-31"," 9854 ","https://example.test/"), {date:null,animal:"9854",returnTo:null});
  assert.equal(parseEchoHistoryPreset("2026-12-22",null,"//example.test/").returnTo,null);
  assert.equal(parseEchoHistoryPreset("2026-12-22",null,"/troupeau/9854#titre-frise").returnTo,"/troupeau/9854#titre-frise");
});
