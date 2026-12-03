import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const [page, session, route, home, animalPage, extras] = await Promise.all([
  readFile(new URL("../app/reproduction/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/reproduction/EchoFieldSessionModal.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/api/echographies/batch/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/troupeau/[nutrav]/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../lib/echo-session-extras.ts", import.meta.url), "utf8"),
]);

test("la vue À écho ouvre une séance et permet réellement la sélection multiple", () => {
  assert.match(page, /Saisir les échographies/);
  assert.match(page, /setEchoSessionCows\(vachesAvecEtat\.filter/);
  assert.match(page, /filterEtat === "JAUNE"[\s\S]*Saisir les échos/);
  assert.match(page, /aria-label={`Sélectionner \$\{vache\.nutrav\}`}/);
  assert.match(page, /Tout sélectionner/);
});

test("la séance utilise une date commune avec calendrier et une saisie rapide par vache", () => {
  assert.match(session, /type="date"/);
  assert.match(session, /Date de la séance/);
  assert.match(session, />\s*Pleine\s*</);
  assert.match(session, />\s*Vide\s*</);
  assert.match(session, /Stade de gestation/);
  assert.match(session, /Début estimé/);
  assert.match(session, /Les .* resteront dans « À écho »/);
});

test("les précisions et suites terrain sont enregistrées avec le batch", () => {
  for (const label of ["Cyclée", "Métrite", "Métrabole à prévoir", "Bolus à prévoir"]) {
    assert.match(extras, new RegExp(label));
  }
  assert.match(session, /ECHO_OBSERVATIONS/);
  assert.match(session, /ECHO_ACTIONS/);
  assert.match(session, /Note facultative/);
  assert.match(session, /\/api\/echographies\/batch/);
  assert.match(route, /prisma\.\$transaction/);
  assert.match(route, /evenementSanitaire\.create/);
  assert.match(route, /resolu: false/);
  assert.match(route, /CREATE_ECHOGRAPHIE_BATCH/);
});

test("les actions issues des échographies remontent avec les numéros sur l’accueil", () => {
  assert.match(home, /interventionsSanitairesUrgentes/);
  assert.match(home, /Metrabol à prévoir/);
  assert.match(home, /intervention\.animal\.nutrav/);
});

test("la fiche vache affiche la remarque d’échographie réellement enregistrée", () => {
  assert.match(animalPage, /observationEcho \?\? currentBreeding\?\.gestation\?\.sousResultat/);
});

test("le bouton après enregistrement ouvre le compte rendu à la date enregistrée", () => {
  assert.match(session, /onDone\(data\.count \?\? completedCows\.length, data\.actionsCount \?\? actionCount, payload\.date\)/);
  assert.match(page, /onDone=\{async \(count, actionsCount, savedDate\) => \{\s*if \(count > 0\) setLastSavedEchoDate\(savedDate\)/);
  assert.match(page, /<EchoRecap bulls=\{taureaux\} lastSavedDate=\{lastSavedEchoDate\}/);
  assert.match(page, /onClick=\{\(\) => selectHistoryDay\(lastSavedDate\)\}>\s*Voir les échographies du/);
  assert.match(page, /function selectHistoryDay\(date: string\)[\s\S]*void load\(date\)/);
});

test("la séance de terrain conserve le tri par numéro et sa recherche rapide", () => {
  assert.match(session, /left\.nutrav\.localeCompare\(right\.nutrav, "fr", \{ numeric: true \}\)/);
  assert.match(session, /const displayedCows = sortedCows\.filter/);
  assert.match(session, /vache\.nutrav\.toLocaleLowerCase\("fr"\)\.includes\(normalizedQuery\)/);
});
