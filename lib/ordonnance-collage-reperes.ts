import { VOIES_ADMINISTRATION } from "./medicament-categories.ts";
import { cleProduitColle } from "./ordonnance-collage.ts";

const cleVoie = (libelle: string) => cleProduitColle(libelle).replace(/[^A-Z]+/g, "");
const codes = new Map(VOIES_ADMINISTRATION.flatMap(({ code, label }) => [[cleVoie(code), code], [cleVoie(label), code]]));
for (const [k, v] of Object.entries({
  IN: "NASALE", INTRANASAL: "NASALE", INTRANASALE: "NASALE", NASAL: "NASALE",
  ORAL: "PO", PEROS: "PO", SOUSCUTANE: "SC",
  INTRAMUSCULAR: "IM", SOUSCUTANEE: "SC",
})) codes.set(k, v);

const SITE_DECRIT = /,\s*((?:(?:sur|dans|au niveau de)\s+(?:le |la |du |de la )?)?(?:côté du cou|face latérale du cou|cou))\s*$/iu;
export function siteVoieCollee(source: string): string | null {
  return SITE_DECRIT.exec(source.trim())?.[1] ?? null;
}

/** Convertit seulement les voies identifiées par le référentiel. Ne déduit
 * pas une voie de « injectable » et ne choisit pas entre plusieurs voies. */
export function normaliserVoiesCollage(source: string | null | undefined): string | null {
  if (!source?.trim()) return null;
  const texte = source.trim().replace(SITE_DECRIT, "").replace(/^(?:par\s+)?voies?(?:\s+d[’']administration)?\s*[:：]?\s+/iu, "");
  const morceaux = texte.split(/\s*(?:[,;/]|\bou\b|\bet\b)\s*/iu).filter(Boolean);
  const vois = morceaux.map((v) => codes.get(cleVoie(v)));
  if (!vois.length || vois.some((v) => !v)) return null;
  return [...new Set(vois)].join(" / ");
}

export interface IdentitePharmacieCollage {
  nom: string;
  aliases?: readonly string[];
}

const cleNom = (s: string) => cleProduitColle(s).replace(/[’'–-]/g, " ").replace(/\s+/g, " ");
export function cleNomSansPresentation(s: string): string {
  let nom = cleNom(s)
    .replace(/^TENALINE\s+L\.\s*A\.?\b\.?/, "TENALINE LA")
    .replace(/^TENALINE LA CLAS\b/, "TENALINE LA")
    .replace(/^DIURIZONE INJECTABLE\b/, "DIURIZONE");
  // Retire uniquement les mentions de contenance, jamais un dosage mg/ml,
  // une concentration (%), les chiffres d'une marque ou le terme « PLUS ».
  nom = nom
    .replace(/\b(?:FLACON|FL\.?|AMPOULE|SERINGUE|BOITE)\s+(?:DE\s+)?\d+(?:[.,]\d+)?\s*(?:ML|L|DOSES?)\b(?!\s*\/)/g, " ")
    .replace(/\(\s*\d+(?:[.,]\d+)?\s*(?:ML|L|D\.?|DOSES?)\s*\)\s*$/g, "")
    .replace(/\b(?:SOLUTION|SOL\.?|SUSPENSION|SUSP\.?|EMULSION)\s+(?:INJECTABLE|INJ\.?)\s*(?:\d+(?:[.,]\d+)?\s*(?:ML|L))?(?:\s+POUR BOVINS)?\s*$/g, "")
    .replace(/[\s.,;]+$/g, "").trim();
  return nom.replace(/^BOVILIS\s+(?=(?:BOVIGRIP|CRYPTIUM|ROTAVEC)\b)/, "");
}

export function correspondancesPharmacieCollage<T extends IdentitePharmacieCollage>(nom: string, catalogue: readonly T[]): T[] {
  const canonique = cleNom(nom);
  const exacts = catalogue.filter((p) => [p.nom, ...(p.aliases ?? [])].some((alias) => cleNom(alias) === canonique));
  if (exacts.length) return exacts;
  const court = cleNomSansPresentation(nom);
  if (!court) return [];
  return catalogue.filter((p) => [p.nom, ...(p.aliases ?? [])].some((alias) => cleNomSansPresentation(alias) === court));
}
