import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("l'acte de la frise a un registre réel, filtré par animal et acte",()=>{
  const fiche=read("app/troupeau/[nutrav]/FicheVacheTerrain.tsx");
  const registry=read("app/reproduction/registre/page.tsx");
  assert.match(fiche,/\/reproduction\/registre\?animal=/);
  assert.match(fiche,/acte=\$\{encodeURIComponent\(saillie.id\)\}/);
  assert.match(registry,/nutrav: animal/);
  assert.match(registry,/id: acte/);
  assert.match(registry,/prisma.saillie.findMany/);
  assert.match(registry,/Retour à la fiche/);
  assert.match(registry,/Voir tous ses actes/);
  assert.match(registry,/Voir tout le troupeau/);
  assert.match(registry,/BreedingRecordActions/);
  assert.match(registry,/version=\{entry.updatedAt.toISOString\(\)\}/);
});
test("registre accessible depuis repro et filtrable par IA",()=>{
  const repro=read("app/reproduction/page.tsx");
  const registry=read("app/reproduction/registre/page.tsx");
  assert.match(repro,/href="\/reproduction\/registre"/);
  assert.match(registry,/pageHref\(1, "IA"\)/);
  assert.match(registry,/pageHref\(1, "NATURELLE"\)/);
  assert.match(registry,/orderBy: \[\{ date: "desc" \}/);
});
test("la page 404 propose un retour et un accès à l'accueil",()=>{
  const page=read("app/not-found.tsx");
  assert.match(page,/<BackButton label="Retour"/);
  assert.match(page,/href="\/"/);
});

test("le registre conserve l’origine même quand la liste n’est plus filtrée par animal",()=>{
  const registry=read("app/reproduction/registre/page.tsx");
  assert.match(registry,/breedingRegistryOrigin\(animal, params.returnTo\)/);
  assert.match(registry,/href=\{origin \?\? "\/reproduction"\}/);
  assert.match(registry,/href=\{breedingRegistryHref\(origin\)\}[^\n]*Voir tout le troupeau/);
  assert.match(registry,/name="returnTo" value=\{origin\}/);
  assert.match(registry,/pageHref = \(nextPage: number, nextType = type\) => breedingRegistryHref\(origin/);
});
