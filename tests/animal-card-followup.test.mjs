import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dateEngraissementValide, dureeEngraissement, lireEngraissement } from "../lib/animal-finishing.mjs";
const read = p => readFileSync(new URL("../"+p, import.meta.url),"utf8");
test("fiche: action de bouclage réservée aux actifs de moins d'un an",()=>{
 const s=read("app/troupeau/[nutrav]/page.tsx");
 assert.match(s,/!animal\.boucleFaite && differenceInYears\(new Date\(\), animal\.danais\) < 1 && animal\.statut === "ACTIF" && <BouclageButton/);
});
test("date historique préservée lors d'une validation répétée",()=>{
 assert.match(read("app/api/animaux/[nutrav]/route.ts"),/animal\.boucleFaite \? animal\.dateBouclage : new Date\(\)/);
});
test("âge au sevrage adulte uniquement si date connue",()=>{
 assert.match(read("app/troupeau/[nutrav]/page.tsx"),/animal\.dateSevrage && differenceInYears\(new Date\(\), animal\.danais\) >= 1/);
});

test("la date de classement reste à confirmer et la correction remplace la date du cycle courant", () => {
  const animal = { id: "cow", nutrav: "1234", categorie: "ENGRAISSEMENT" };
  const trace = (id, createdAt, data, conduite) => ({
    id, createdAt: new Date(createdAt),
    revertData: JSON.stringify([{ op: "update", model: "animal", where: { id: animal.id }, data, conduite }]),
  });
  const premierDebut = trace("debut1", "2026-07-12", { categorie: "VACHE" }, { type: "engraissement", jour: "2026-07-10" });
  const finPremier = trace("fin1", "2026-07-30", { categorie: "ENGRAISSEMENT" });
  const classement = trace("debut2", "2026-10-24T23:15:00Z", { categorie: "A_ENGRAISSER" });
  const correction = trace("correction", "2026-11-25", {}, { type: "engraissement", jour: "2026-10-20", correction: true });

  assert.deepEqual(lireEngraissement(animal, [classement, finPremier, premierDebut]).debut,
    { id: "debut2", jour: "2026-10-25", confirme: false });
  const suivi = lireEngraissement(animal, [correction, classement, finPremier, premierDebut]);
  assert.equal(suivi.debut.jour, "2026-10-20");
  assert.deepEqual(suivi.historique.map(debut => debut.jour), ["2026-10-20", "2026-07-10"]);
});

test("la durée utilise les jours calendaires et s’arrête à la sortie", () => {
  assert.equal(dateEngraissementValide("2026-02-29"), false);
  assert.equal(dateEngraissementValide("2024-02-29"), true);
  assert.equal(dureeEngraissement("2026-10-24", "2026-10-26"), 2);
  assert.equal(dureeEngraissement("2026-10-24", null), null);
  assert.equal(dureeEngraissement("2026-10-24", "2026-10-23"), null);
});
