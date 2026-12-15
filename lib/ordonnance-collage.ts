export interface ProduitColle {
  nom: string;
  presentation: string;
  quantite: string;
  lot: string;
  voie: string;
}

export interface OrdonnanceCollee {
  numero: string;
  date: string;
  veterinaireNom: string;
  produits: ProduitColle[];
}

function nettoyer(champ: string) {
  return champ.trim().replace(/\s+/gu, " ");
}

export function variantesNumeroOrdonnance(numero: string): string[] {
  const lu = nettoyer(numero);
  const canonique = lu.replace(/\s*\[\s*V\s*\]$/iu, "").trim();
  return [...new Set([lu, canonique, `${canonique}[V]`, `${canonique} [V]`])];
}

function dateOrdonnance(date: string): string | null {
  const fr = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  const iso = fr ? `${fr[3]}-${fr[2]}-${fr[1]}` : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const jour = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(jour.getTime()) || jour.toISOString().slice(0, 10) !== iso) return null;
  return iso;
}

const inconnu = (s: string) => s === "?" || s === "—" ? "" : s;
export function lireOrdonnanceCollee(raw: string): OrdonnanceCollee {
  if (raw.length > 20000) throw new Error("Le texte est trop long.");
  const lignes = raw.replace(/^\uFEFF/, "").split(/\r?\n/u).map((l) => l.trim()).filter(Boolean);
  if (lignes[0]?.startsWith("\x60\x60\x60") && lignes.at(-1) === "\x60\x60\x60") {
    lignes.shift();
    lignes.pop();
  }
  if (lignes.length < 2 || lignes.length > 51) throw new Error("Colle l’en-tête et au moins un médicament.");
  const entete = lignes[0].split("|").map(nettoyer);
  const [type, numero, date, veterinaireNom] = entete;
  const iso = date ? dateOrdonnance(date) : null;
  if (!/^ORDO(?:NNANCE)?$/i.test(type) || entete.length !== 4 || !numero || numero === "?" || numero.length > 100 || !iso || veterinaireNom.length > 120) {
    throw new Error("En-tête attendu : ORDO | numéro | JJ/MM/AAAA | vétérinaire");
  }
  const produits = lignes.slice(1).map((ligne, i) => {
    const champs = ligne.split("|").map((ch) => inconnu(nettoyer(ch)));
    const [nom, presentation, quantite, lot, voie = ""] = champs;
    if ((champs.length !== 4 && champs.length !== 5) || !nom || nom.length > 160 || presentation.length > 160
      || lot.length > 80 || voie.length > 120 || (quantite && !/^[1-9]\d{0,3}$/.test(quantite))) {
      throw new Error(`Produit ${i + 1} : nom | présentation | quantité délivrée | lot. Mets ? si une valeur est inconnue.`);
    }
    return { nom, presentation, quantite, lot, voie };
  });
  return { numero, date: iso, veterinaireNom: inconnu(veterinaireNom), produits };
}

// Les accents et la casse n'empêchent pas une correspondance exacte ; aucun choix approximatif.
export function cleProduitColle(value: string) {
  return nettoyer(value.normalize("NFD").replace(/\p{Diacritic}/gu, "")).toLocaleUpperCase("fr");
}

export function conditionnementColle(presentation: string, quantite: string) {
  if (!presentation.trim()) return null;
  return [quantite.trim(), presentation.trim()].filter(Boolean).join(" ");
}

export function produitUniqueParNom<T extends { nom: string }>(nom: string, produits: readonly T[]): T | null {
  const cle = cleProduitColle(nom);
  const exacts = produits.filter((p) => cleProduitColle(p.nom) === cle);
  return exacts.length === 1 ? exacts[0] : null;
}
