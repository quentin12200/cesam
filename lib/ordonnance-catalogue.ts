import { conditionnementCanonique } from "./ordonnance-packaging.ts";

interface FormatPharmacie {
  quantiteFlacon: number | null;
  uniteFlacon: string | null;
  doses: number;
}

export function propositionOrdonnance(medicament: {
  voie: string | null;
  temporaire?: boolean;
  formats: readonly FormatPharmacie[];
}) {
  const voie = medicament.voie?.trim() || "";
  const format = medicament.formats.length === 1 ? medicament.formats[0] : null;
  const contenu = format?.quantiteFlacon && format.quantiteFlacon > 0 && format.uniteFlacon ? format.quantiteFlacon : null;
  const doses = format && format.doses > 0 ? format.doses : null;
  return {
    voieExtraite: !medicament.temporaire && !/^(?:à renseigner|à vérifier|inconnue|non renseignée)$/i.test(voie) ? voie : "",
    conditionnement: !medicament.temporaire && format && (contenu !== null || doses !== null)
      ? conditionnementCanonique({
        deliveredQuantity: null, containerType: "flacon", contentValue: contenu,
        contentUnit: contenu === null ? null : format.uniteFlacon, dosesPerContainer: doses,
        sourceText: null, needsVerification: false, rawContainerType: null,
      }) ?? "" : "",
  };
}

export interface LigneCatalogueOrdonnance {
  medicamentId: string;
  voieExtraite: string | null;
  conditionnement: string | null;
  numeroLot?: string | null;
}

export function lireLignesCatalogue(value: unknown): LigneCatalogueOrdonnance[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 50) return null;
  const ids = new Set<string>();
  const result: LigneCatalogueOrdonnance[] = [];
  for (const line of value) {
    if (!line || typeof line !== "object" || typeof line.medicamentId !== "string"
      || !line.medicamentId.trim() || line.medicamentId.length > 100 || ids.has(line.medicamentId)) return null;
    const valid = (field: unknown, length: number) => field == null || (typeof field === "string" && field.length <= length);
    if (!valid(line.voieExtraite, 120) || !valid(line.conditionnement, 300) || !valid(line.numeroLot, 80)) return null;
    const texte = (v: string | null | undefined) => v?.trim() || null;
    ids.add(line.medicamentId);
    result.push({ medicamentId: line.medicamentId, voieExtraite: texte(line.voieExtraite), conditionnement: texte(line.conditionnement), ...(line.numeroLot !== undefined && { numeroLot: texte(line.numeroLot) }) });
  }
  return result;
}
