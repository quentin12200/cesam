export const SOURCE_CONSIGNES_COLLEES = "Consignes de l’ordonnance collée";

export const FORMAT_ORDONNANCE_COLLEE = [
  "ORDO | NUMÉRO | JJ/MM/AAAA | Vétérinaire | Coordonnées",
  "Produit | présentation | quantité délivrée | lot | voie | dose | fréquence / durée | viande j | abats j | lait j | précautions",
].join("\n");

export const CONSIGNE_PHOTO_ORDONNANCE = [
  "Transcris les photos de cette ordonnance vétérinaire dans le format Césame ci-dessous. Regroupe les pages d’une même ordonnance dans un seul bloc. Respecte l’ordre et le nombre des champs, séparés par des barres verticales. Donne le bloc seul, sans transformer les libellés de l’exemple en lignes supplémentaires.",
  FORMAT_ORDONNANCE_COLLEE,
  "Reprends le nom exact du produit, sa présentation et le nombre de conditionnements explicitement délivrés. Ne confonds pas le volume du flacon, la quantité délivrée et la dose par administration. Recopie la dose avec son unité et sa base (par animal, par kg ou par 100 kg), la voie et le rythme tels qu’ils figurent sur l’ordonnance, sans les déduire.",
  "Inscris uniquement des jours entiers dans les champs de délais d’attente. Mets 0 seulement si zéro ou l’absence de délai est explicitement indiqué. Pour un délai en heures, conditionnel, ou une mention « non applicable » ou « ne pas utiliser », garde le texte exact dans Précautions et mets ? dans le délai concerné. N’utilise pas ? et 0 comme synonymes.",
  "Mets ? dans toute case absente, coupée, ambiguë ou illisible. Ne complète rien à partir d’une autre ordonnance, d’une fiche produit ou de connaissances générales. Si le numéro, la date ou l’identité d’un médicament manque, signale le blocage et demande une photo lisible avant de donner un bloc à importer.",
].join("\n\n");

export const delaiColleValide = (v?: string) => !v || /^(?:0|[1-9]\d{0,3})$/.test(v);

export interface ProduitColle {
  nom: string;
  presentation: string;
  quantite: string;
  lot: string;
  voie: string;
  dosePrescrite?: string;
  rythme?: string;
  viande?: string;
  abats?: string;
  lait?: string;
  precautions?: string;
}

export interface OrdonnanceCollee {
  numero: string;
  date: string;
  veterinaireNom: string;
  veterinaireContact?: string;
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
  const [type, numero, date, veterinaireNom, contact = ""] = entete;
  const iso = date ? dateOrdonnance(date) : null;
  if (!/^ORDO(?:NNANCE)?$/i.test(type) || ![4, 5].includes(entete.length) || !numero || numero === "?" || numero.length > 100 || !iso || veterinaireNom.length > 120 || contact.length > 400) {
    throw new Error("En-tête attendu : ORDO | numéro | JJ/MM/AAAA | vétérinaire | coordonnées (facultatif)");
  }
  const produits = lignes.slice(1).map((ligne, i) => {
    const champs = ligne.split("|").map((ch) => inconnu(nettoyer(ch)));
    const [nom, presentation, quantite, lot, voie = "", dosePrescrite = "", rythme = "", viande = "", abats = "", lait = "", precautions = ""] = champs;
    if (![4, 5, 11].includes(champs.length) || !nom || nom.length > 160 || presentation.length > 160
      || lot.length > 80 || voie.length > 120
      || [dosePrescrite, rythme, precautions].some((x) => x.length > 900)
      || [viande, abats, lait].some((x) => !delaiColleValide(x)) || (quantite && !/^[1-9]\d{0,3}$/.test(quantite))) {
      throw new Error(`Produit ${i + 1} : nom | présentation | quantité délivrée | lot. Mets ? si une valeur est inconnue.`);
    }
    return {
      nom, presentation, quantite, lot, voie,
      ...(champs.length === 11 && { dosePrescrite, rythme, viande, abats, lait, precautions }),
    };
  });
  return { numero, date: iso, veterinaireNom: inconnu(veterinaireNom), ...(contact && { veterinaireContact: inconnu(contact) }), produits };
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

export function ecrireOrdonnanceCollee(ordo: OrdonnanceCollee): string {
  const champ = (s?: string) => {
    if (s?.includes("|")) throw new Error("Retire le caractère | des champs modifiés.");
    return nettoyer(s ?? "") || "?";
  };
  return [
    ["ORDO", ordo.numero, ordo.date, ordo.veterinaireNom, ordo.veterinaireContact].map(champ).join(" | "),
    ...ordo.produits.map((p) => [p.nom, p.presentation, p.quantite, p.lot, p.voie, p.dosePrescrite, p.rythme, p.viande, p.abats, p.lait, p.precautions].map(champ).join(" | ")),
  ].join("\n");
}

function objetJson(value: string | null) {
  try {
    const item: unknown = value ? JSON.parse(value) : null;
    return item && typeof item === "object" && !Array.isArray(item) ? item as Record<string, unknown> : null;
  } catch { return null; }
}

export function lireContactOrdonnance(value: string | null): string | null {
  const json = objetJson(value);
  return typeof json?.contactPrescripteurColle === "string" ? json.contactPrescripteurColle : null;
}

export function conserverContactOrdonnance(value: string | null, contact: string): string | undefined {
  if (!contact || lireContactOrdonnance(value)) return undefined;
  const json = objetJson(value);
  // Ne jamais écraser une extraction ancienne au format inconnu.
  if (value && !json) return undefined;
  return JSON.stringify({ ...json, contactPrescripteurColle: contact });
}
