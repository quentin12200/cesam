import assert from "node:assert/strict";
import { test } from "node:test";
import { correspondAuFiltreRepro, getSuiviReproductionTroupeau } from "./troupeau-reproduction.ts";

type Animal = Parameters<typeof getSuiviReproductionTroupeau>[0];
const now = new Date("2026-12-12T23:05:00Z");
const base: Animal = {
  categorie: "GRANDE_GENISSE", danais: new Date("2024-01-01"), estGenisse: true, sexbov: "F",
  aEchographier: false, reproductionEtatManuel: null, reproductionEtatModifieAt: null,
  demandesEchographie: [], saillies: [], velagesVache: [],
};
const saillie = { id: "s1", date: new Date("2026-03-04") };
const terme = new Date("2026-12-12T12:00:00Z");

test("aucun résultat enregistré ne compte pas comme un diagnostic vide", () => {
  const suivi = getSuiviReproductionTroupeau(base, now);
  assert.equal(suivi.etat, "INCONNU");
  assert.equal(correspondAuFiltreRepro(suivi, "VIDE"), false);
  assert.equal(correspondAuFiltreRepro(suivi, "INCONNU"), true);
  assert.equal(getSuiviReproductionTroupeau({ ...base, saillies: [saillie] }, now).etat, "GRIS");
});

test("l’écho à faire et le dernier diagnostic peuvent coexister", () => {
  const demandesEchographie = [{ etat: "A_FAIRE" }];
  const suivi = getSuiviReproductionTroupeau({
    ...base, demandesEchographie, saillies: [
      { ...saillie, gestation: { etat: "ROUGE", dateVelagePrevue: null, resultatEcho: "VIDE" } },
    ],
  }, now);
  assert.equal(suivi.etat, "ROUGE");
  assert.equal(correspondAuFiltreRepro(suivi, "VIDE"), true);
  assert.equal(correspondAuFiltreRepro(suivi, "A_ECO"), true);
  assert.equal(getSuiviReproductionTroupeau({ ...base, demandesEchographie }, now).etat, "JAUNE");
});

test("un diagnostic vide sans saillie est pris en compte jusqu’à une nouvelle tentative", () => {
  const vide = { ...base, reproductionEtatManuel: "ROUGE", reproductionEtatModifieAt: new Date("2026-03-01") };
  assert.equal(getSuiviReproductionTroupeau(vide, now).etat, "ROUGE");
  assert.equal(getSuiviReproductionTroupeau({ ...vide, saillies: [saillie] }, now).etat, "GRIS");
});

test("une femelle à engraisser peut être gestante et le terme bascule à minuit en France", () => {
  const animal = {
    ...base, categorie: "A_ENGRAISSER", saillies: [{ ...saillie, gestation: { etat: "VERT", dateVelagePrevue: terme } }],
  };
  const leJourDuTerme = getSuiviReproductionTroupeau(animal, new Date("2026-12-12T22:55:00Z"));
  const lendemain = getSuiviReproductionTroupeau(animal, now);
  assert.equal(leJourDuTerme.etat, "ROSE");
  assert.equal(leJourDuTerme.joursAvantTerme, 0);
  assert.equal(lendemain.etat, "DEPASSE");
  assert.equal(lendemain.joursAvantTerme, -1);
  assert.equal(correspondAuFiltreRepro(lendemain, "IMMINENTE"), false);
  assert.equal(correspondAuFiltreRepro(lendemain, "DEPASSE"), true);
  assert.equal(correspondAuFiltreRepro(lendemain, "PLEINE"), true);
});

test("une gestation du cycle précédent ne ressort plus dans les termes dépassés", () => {
  const suivi = getSuiviReproductionTroupeau({
    ...base, saillies: [{ ...saillie, gestation: { etat: "VERT", dateVelagePrevue: terme } }],
    velagesVache: [{ date: new Date("2026-12-11") }],
  }, now);
  assert.equal(suivi.etat, "REPOS");
  assert.equal(suivi.terme, null);
});
