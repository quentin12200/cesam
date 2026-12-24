import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireSortieAffichee } from "./animal-exit-display.ts";

const animal = { statut: "SORTI", sexbov: "M", danais: new Date("2020-03-15"), notes: null };
test("une vente existante est prioritaire et fournit une date, un poids vif et un libellé", () => {
  const r = lireSortieAffichee({ ...animal, sortie: { id: "vente", type: "ELEVAGE", date: new Date("2020-12-02"), poids: 365, poidsVifVente: 354 } });
  assert.equal(r?.label, "Vendu");
  assert.equal(r?.titreFrise, "Vente vif");
  assert.equal(r?.date?.toISOString().slice(0, 10), "2020-12-02");
  assert.equal(r?.detail, "Poids vif de vente : 354 kg");
});
test("une sortie Synel documentée affiche sa date sans inventer une vente ou un décès", () => {
  const r = lireSortieAffichee({ ...animal, sexbov:"F", notes:"Archive Synel · date de sortie déclarée : 2022-10-15 · lot 1234567890abcdef" });
  assert.equal(r?.label, "Sortie");
  assert.equal(r?.date?.toISOString().slice(0, 10), "2022-10-15");
  assert.equal(r?.source, "synel");
  assert.equal(r?.deces, false);
});
test("aucune date inventée pour une sortie non documentée ou incohérente", () => {
  for (const notes of ["Sortie 2025-01-03", "Archive Synel · date de sortie déclarée : 2020-02-31 · lot 1234567890abcdef", "Archive Synel · date de sortie déclarée : 2019-10-15 · lot 1234567890abcdef"]) {
    assert.equal(lireSortieAffichee({ ...animal, notes })?.date, null);
  }
  assert.equal(lireSortieAffichee({ ...animal, statut: "ACTIF" }), null);
  assert.equal(lireSortieAffichee({ ...animal, statut: "MORT", sexbov: "F" })?.label, "Décédée");
});
test("le décès reste un décès, le poids carcasse n’est jamais présenté comme vif", () => {
  const mort = lireSortieAffichee({ ...animal, sortie: { id: "mort", type: "MORT", date: new Date("2020-12-02") } });
  assert.equal(mort?.titreFrise, "Décès");
  assert.equal(mort?.deces, true);
  assert.equal(lireSortieAffichee({ ...animal, sortie: { id: "b", type: "BOUCHERIE", date: new Date("2020-12-02"), poids: 300, modeVente: "CARCASSE" } })?.detail, undefined);
});
test("la fiche et sa frise utilisent la même sortie, sans âge actuel ni badge brut", () => {
  const fiche = readFileSync(new URL("../app/troupeau/[nutrav]/FicheVacheTerrain.tsx", import.meta.url), "utf8");
  const journal = readFileSync(new URL("../app/troupeau/[nutrav]/AnimalJournal.tsx", import.meta.url), "utf8");
  assert.match(fiche, /lireSortieAffichee\(animal\)/);
  assert.match(fiche, /!sortieAffichee && ` · \$\{formatAge\(animal\.danais\)\}`/);
  assert.match(fiche, /sortieAffichee\?\.date[\s\S]*?titreFrise/);
  assert.doesNotMatch(fiche, /\{animal\.statut\}<\/span>/);
  assert.match(journal, /sorties: \{ label: "Sorties"/);
});
