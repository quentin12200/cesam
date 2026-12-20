import { cleProduitColle, type ProduitColle } from "./ordonnance-collage.ts";

export function ageMinimalColle(texte?: string): string | null {
  const phrases = texte?.split(/(?<=[.!?;])\s+/u).filter(phrase => !/\b(?:interdit|contre.indiqu|ne\s+pas|jamais|sauf|sous réserve)\b/iu.test(phrase));
  const lu = phrases?.join(" ").match(/(?<![\p{L}])à partir (?:du jour de la naissance|de la naissance|de l[’']âge de \d+ (?:jours?|semaines?|mois|ans?))/iu)?.[0];
  return lu ? (/naissance/iu.test(lu) ? "Dès la naissance" : lu.charAt(0).toUpperCase() + lu.slice(1)) : null;
}

// Une suggestion à confirmer, jamais une équivalence automatique de formulations.
export function suggestionNasalgen<T extends { nom: string; temporaire?: boolean }>(nom: string, catalogue: readonly T[]): T | null {
  if (!/^BOVILIS NASALGEN C\b(?:\s+\d+\s*(?:D\.?|DOSES?)\s*\+\s*SOLV(?:ANT)?)?$/iu.test(cleProduitColle(nom))) return null;
  const candidats = catalogue.filter(p => !p.temporaire && cleProduitColle(p.nom) === "NASALGEN");
  return candidats.length === 1 ? candidats[0] : null;
}

type SourceCollagePharmacie = {
  transcription: ProduitColle;
  ageMinimalRetenu: string | null;
  aliasConfirme: boolean;
};

function evidenceObjet(raw: string | null) {
  try {
    const v: unknown = raw && JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
  } catch { return null; }
}

export function lireCollagePharmacie(raw: string | null): SourceCollagePharmacie | null {
  const source = evidenceObjet(raw)?.collagePharmacie as Partial<SourceCollagePharmacie> | undefined;
  if (!source || typeof source.transcription?.nom !== "string") return null;
  return { transcription: source.transcription, ageMinimalRetenu: typeof source.ageMinimalRetenu === "string" ? source.ageMinimalRetenu : null, aliasConfirme: source.aliasConfirme === true };
}

export function conserverCollagePharmacie(raw: string | null, transcription: ProduitColle, retenirAge: boolean, aliasConfirme: boolean): string | undefined {
  const ancien = evidenceObjet(raw);
  if (raw && !ancien) return undefined;
  const source = lireCollagePharmacie(raw);
  return JSON.stringify({...ancien, collagePharmacie: {
    transcription: source?.ageMinimalRetenu && source.ageMinimalRetenu !== ageMinimalColle(transcription.precautions)
      ? { ...transcription, precautions: source.transcription.precautions } : transcription,
    ageMinimalRetenu: source?.ageMinimalRetenu ?? (retenirAge ? ageMinimalColle(transcription.precautions) : null),
    aliasConfirme: aliasConfirme || (source?.aliasConfirme === true && cleProduitColle(source.transcription.nom) === cleProduitColle(transcription.nom)),
  } satisfies SourceCollagePharmacie});
}

export function aliasColles(lignes: readonly { evidenceJson: string | null }[]): string[] {
  return [...new Set(lignes.flatMap(ligne => {
    const source = lireCollagePharmacie(ligne.evidenceJson);
    return source?.aliasConfirme ? [source.transcription.nom] : [];
  }))];
}
