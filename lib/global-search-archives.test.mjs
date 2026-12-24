import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

// Read-only fixtures: execute the real search route without opening a database.
function load(path, imports = {}) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", js)(name => {
    if (!(name in imports)) throw new Error("Unexpected import: " + name);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}
const { lireSortieAffichee } = load("./animal-exit-display.ts", {"./sale-weight-quality.ts":load("./sale-weight-quality.ts")});
const base = { danais: new Date("2024-01-01"), sexbov: "M", estGenisse: false, categorie: "VEAU_M", notes: null, vaccinations: [], pesees: [{ poids: 340 }], saillies: [], sortie: null };
const animals = [
  { ...base, id: "1", nutrav: "1001", nunati: "9900001001", numeroNational: "FR9900001001", nobovi: "Présent 1002", statut: "ACTIF" },
  { ...base, id: "2", nutrav: "1002", nunati: "9900001002", numeroNational: "FR9900001002", nobovi: "Vendu test", statut: "SORTI", sortie: { id: "vente", type: "ELEVAGE", date: new Date("2024-11-01"), categorieSortie: "VEAU" } },
  { ...base, id: "3", nutrav: "1003", nunati: "9900001003", numeroNational: "FR9900001003", nobovi: null, statut: "MORT", sortie: { id: "mort", type: "MORT", date: new Date("2024-02-01") } },
];
function matches(a, term) {
  return Object.entries(term).every(([key, condition]) => {
    if (typeof condition === "string") return a[key] === condition;
    if (condition.in) return condition.in.includes(a[key]);
    return a[key]?.toLowerCase().includes(condition.contains.toLowerCase()) ?? false;
  });
}
const queries = [];
const { GET } = load("../app/api/search/route.ts", {
  "next/server": { NextResponse: { json: x => x } },
  "@/lib/prisma": { prisma: { animal: { findMany: async query => {
    queries.push(query);
    return animals.filter(a => (!query.where.statut || a.statut === query.where.statut) && query.where.OR.some(term => matches(a, term))).slice(0, query.take);
  } } } },
  "date-fns": { differenceInDays: (a, b) => (a-b)/86400000 },
  "@/lib/utils": { getCategorieLabel: () => "Veau", isMheVendable: () => ({ vendable: true, reason: "test" }) },
  "@/lib/animal-exit-display": { lireSortieAffichee },
});
const search = (q, archives = false) => GET({ nextUrl: new URL("https://test.invalid/api/search?q=" + encodeURIComponent(q) + (archives ? "&archives=1" : "")) });
test("la recherche générale retrouve le vendu exact, avant les correspondances partielles, sans doublon", async () => {
  const rows = await search("1002", true);
  assert.deepEqual(rows.map(x => x.nutrav), ["1002", "1001"]);
  assert.equal(rows[0].sortieLabel, "Vendu");
  assert.equal(rows[0].ageLabel, "");
  assert.equal(rows[0].dernierPoids, null);
  assert.equal(rows[1].sortieLabel, null);
});
test("la recherche retrouve le numéro national complet et les décès", async () => {
  const rows = await search("FR 9900001003", true);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sortieLabel, "Décédé");
  assert.equal(rows[0].mheVendable, false);
});
test("les sélecteurs sanitaires gardent exclusivement les présents", async () => {
  const rows = await search("1002");
  assert.deepEqual(rows.map(x => x.nutrav), ["1001"]);
  assert.equal(queries.at(-1).where.statut, "ACTIF");
});
