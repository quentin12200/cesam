import test from "node:test";
import assert from "node:assert/strict";
import { conditionnementColle, delaiColleValide, ecrireOrdonnanceCollee, lireOrdonnanceCollee, produitUniqueParNom, variantesNumeroOrdonnance } from "./ordonnance-collage.ts";

test("lit une ordonnance sur plusieurs lignes, sans compléter les quantités inconnues", () => {
  const lu = lireOrdonnanceCollee("ORDO | FICTIF-1[V] | 10/10/2026 | Dr Exemple\r\nProduit fictif | flacon de 50 ml | 4 | LOT1 | SC\r\nProduit B | flacon de 10 ml | ? | ?\r\n");
  assert.equal(lu.date, "2026-10-10");
  assert.deepEqual(lu.produits, [
    { nom: "Produit fictif", presentation: "flacon de 50 ml", quantite: "4", lot: "LOT1", voie: "SC" },
    { nom: "Produit B", presentation: "flacon de 10 ml", quantite: "", lot: "", voie: "" },
  ]);
  assert.equal(conditionnementColle(lu.produits[0].presentation, lu.produits[0].quantite), "4 flacon de 50 ml");
  assert.equal(conditionnementColle(lu.produits[1].presentation, lu.produits[1].quantite), "flacon de 10 ml");
});
test("rejette date invalide, quantité non entière et ligne incomplète", () => {
  assert.throws(() => lireOrdonnanceCollee("ORDO | TEST | 31/02/2026 | ?\nP | f | 1 | ?"), /En-tête/);
  assert.throws(() => lireOrdonnanceCollee("ORDO | TEST | 01/02/2026 | ?\nP | f | 0.5 | ?"), /Produit 1/);
  assert.throws(() => lireOrdonnanceCollee("ORDO | TEST | 01/02/2026 | ?\nP | f"), /Produit 1/);
});
test("ne choisit ni variante approximative ni fiche ambiguë", () => {
  assert.deepEqual(produitUniqueParNom("Tést A", [{ id: "a", nom: "TEST A" }]), { id: "a", nom: "TEST A" });
  assert.equal(produitUniqueParNom("TEST B", [{ nom: "TEST B 250 ml" }]), null);
  assert.equal(produitUniqueParNom("TEST A", [{ nom: "TEST À" }, { nom: "TEST A" }]), null);
  assert.ok(variantesNumeroOrdonnance("FICTIF-1[V]").includes("FICTIF-1"));
});

test("relit les coordonnées, les consignes et le délai zéro sans transformer l'inconnu", () => {
  const lu = lireOrdonnanceCollee("ORDO | LONG | 10/10/2026 | Dr Exemple | Cabinet exemple\nProduit fictif | flacon de 50 ml | ? | LOT1 | SC | Texte prescription | Rythme inscrit | 0 | ? | 5 | Précaution");
  assert.equal(lu.veterinaireContact, "Cabinet exemple");
  assert.equal(lu.produits[0].viande, "0");
  assert.equal(lu.produits[0].abats, "");
  assert.equal(lu.produits[0].dosePrescrite, "Texte prescription");
  assert.equal(lu.produits[0].rythme, "Rythme inscrit");
  assert.equal(lu.produits[0].precautions, "Précaution");
});

test("aller-retour du texte préparé : identité, posologie, quantité et délais distincts", () => {
  const lu = lireOrdonnanceCollee("ORDO | ESSAI-PHOTO | 19/12/2026 | Dr Fictif | Cabinet fictif\nProduit fictif | flacon fictif X | 3 | B1 | SC | Texte de dose signé | Texte de fréquence signé | 0 | ? | 4 | Abats : mention conditionnelle à vérifier");
  assert.deepEqual(lireOrdonnanceCollee(ecrireOrdonnanceCollee(lu)), lu);
  assert.equal(lu.produits[0].quantite, "3");
  assert.equal(lu.produits[0].viande, "0");
  assert.equal(lu.produits[0].abats, "");
  assert.equal(delaiColleValide("48 h"), false);
  assert.equal(delaiColleValide(""), true);
});
