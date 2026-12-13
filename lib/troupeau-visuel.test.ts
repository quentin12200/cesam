import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES_LABELS } from "./utils.ts";
import { compterFacettes, FAMILLES_TROUPEAU, ORDRE_CATEGORIES, REPRO_BARRE, REPRO_LISERE, type AnimalFacette } from "./troupeau-visuel.ts";

const now = new Date("2026-11-30T12:00:00Z");
const ilYa = (jours: number) => new Date(now.getTime() - jours * 86400000);
const animal = (o: Partial<AnimalFacette>): AnimalFacette => ({ sexbov: "F", danais: ilYa(2000), estGenisse: false, categorie: null, sevreFait: true, ...o });

const vache = animal({ categorie: "VACHE" });
const vache2 = animal({ categorie: "VACHE" });
const genisse = animal({ categorie: "GRANDE_GENISSE", estGenisse: true, danais: ilYa(800) });
const velle = animal({ categorie: "VELLE", danais: ilYa(120), sevreFait: false });
const veau = animal({ categorie: "VEAU_M", sexbov: "M", danais: ilYa(90), sevreFait: false });
const tous = [vache, vache2, genisse, velle, veau];

test("toutes les catégories ont une famille, et les familles ont des couleurs distinctes", () => {
  assert.deepEqual([...ORDRE_CATEGORIES].sort(), Object.keys(CATEGORIES_LABELS).sort());
  assert.equal(new Set(FAMILLES_TROUPEAU.map((famille) => famille.couleur)).size, FAMILLES_TROUPEAU.length);
  assert.ok(FAMILLES_TROUPEAU.length <= 8);
});

test("chaque état de reproduction a un liseré et une barre", () => {
  for (const etat of ["VERT", "ROSE", "JAUNE", "GRIS", "ROUGE", "REPOS", "DEPASSE", "INCONNU"] as const) {
    assert.match(REPRO_LISERE[etat], /^border-l-/);
    assert.match(REPRO_BARRE[etat], /^bg-/);
  }
});

test("la composition ignore le filtre catégorie, les compteurs suivent les autres filtres", () => {
  const facettes = compterFacettes(
    { sansCategorie: tous, parRepro: { IMMINENTE: [vache], PLEINE: [vache, vache2], A_ECO: [genisse], VIDE: [genisse, velle], DEPASSE: [], INCONNU: [] }, sante: [veau], vue: [vache, vache2] },
    { categorie: "VACHE" },
    now,
  );
  const familles = Object.fromEntries(facettes.familles.map((famille) => [famille.id, famille.total]));
  assert.deepEqual(familles, { vaches: 2, genisses: 1, velles: 1, males: 1, "a-engraisser": 0, engraissement: 0 });
  assert.equal(facettes.categories.find((item) => item.categorie === "VACHE")?.total, 2);
  assert.equal(facettes.categories.find((item) => item.categorie === "VEAU_M")?.total, 1);
  // Filtre « Vache » actif : les compteurs de reproduction ne comptent que les vaches.
  assert.deepEqual(facettes.repro, { IMMINENTE: 1, PLEINE: 2, A_ECO: 0, VIDE: 0, DEPASSE: 0, INCONNU: 0 });
  assert.equal(facettes.sante, 0);
  assert.equal(facettes.nonSevres, 0);
});

test("sans filtre, les non sevrés et la santé comptent tout le troupeau", () => {
  const facettes = compterFacettes(
    { sansCategorie: tous, parRepro: { IMMINENTE: [], PLEINE: [], A_ECO: [], VIDE: [], DEPASSE: [], INCONNU: [] }, sante: [veau], vue: tous },
    {},
    now,
  );
  assert.equal(facettes.nonSevres, 2);
  assert.equal(facettes.sante, 1);
});
