import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const source = read("app/troupeau/[nutrav]/EditAnimalDrawer.tsx");
const layer = read("components/ModalLayer.tsx");

test("la modification de la fiche utilise le plan supérieur natif malgré le header isolé", () => {
  assert.match(source, /<ModalLayer\b/);
  assert.match(layer, /<dialog\b/);
  assert.match(layer, /dialog\.showModal\(\)/);
  assert.match(layer, /createPortal\(/);
  assert.match(layer, /document.body/);
  assert.match(layer, /if \(dialog\.open\) dialog\.close\(\)/);
  assert.match(layer, /event\.preventDefault\(\)/);
  assert.match(layer, /event\.target === event\.currentTarget\) onDismiss\(\)/);
  assert.doesNotMatch(source, /fixed inset-0 z-50/);
});

test("l’édition par lien, les champs et la sauvegarde restent accessibles", () => {
  assert.match(source, /get\("edit"\) === "1"/);
  assert.match(source, /labelledBy=\{drawerId \+ "-titre"\}/);
  assert.match(source, /htmlFor=\{drawerId \+ "-nom"\}/);
  assert.match(source, /id=\{drawerId \+ "-nom"\}/);
  assert.match(source, /initialFocusRef=\{closeButton\}/);
  assert.match(layer, /initialFocusRef\?\.current\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(source, /max-h-\[85dvh\] overflow-y-auto overscroll-contain/);
  assert.match(source, /method: "PATCH"/);
  assert.match(source, /router\.refresh\(\)/);
});

test("les formulaires partagés et liés à des entêtes fixes utilisent la même couche", () => {
  for (const file of [
    "app/troupeau/[nutrav]/EchoModal.tsx",
    "app/components/ReproductionModalProvider.tsx",
    "components/SelectionModal.tsx",
    "components/GlobalSettingsButton.tsx",
    "app/troupeau/[nutrav]/EchoStatusBadge.tsx",
    "components/RecordActionsMenu.tsx",
  ]) {
    assert.match(read(file), /<ModalLayer\b/, file);
  }
  assert.doesNotMatch(read("app/components/ReproductionModalProvider.tsx"), /addEventListener\("keydown", closeOnEscape\)/);
  assert.doesNotMatch(read("components/SelectionModal.tsx"), /addEventListener\("keydown", closeOnEscape\)/);
});
