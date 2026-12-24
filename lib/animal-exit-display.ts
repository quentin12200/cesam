import { lotWeightLabel, type SaleWeightQuality } from "./sale-weight-quality.ts";

type SortieEnregistree = {
  id: string;
  type: string;
  date: Date;
  poidsVifVente?: number | null;
  poidsVif?: number | null;
  poids?: number | null;
  modeVente?: string | null;
  acheteur?: string | null;
  categorieSortie?: string | null;
  poidsCarcasse?: number | null;
  causeMortalite?: string | null;
  notes?: string | null;
};

type AnimalPourSortie = {
  statut: string;
  sexbov: string;
  danais: Date;
  categorie?: string | null;
  notes?: string | null;
  sortie?: SortieEnregistree | null;
};

export type SortieAffichee = {
  id: string;
  date: Date | null;
  label: string;
  titreFrise: string;
  detail?: string;
  source: "cesam" | "synel" | "statut";
  deces: boolean;
  acheteur?: string;
  poidsFinal?: { kg: number; nature: "vif" | "carcasse" };
  poidsJourVieVente?: number;
  poidsLot?: SaleWeightQuality;
  categorieLabel?: string;
};

function lireDateArchive(notes: string | null | undefined, naissance: Date): Date | null {
  // Seul le marqueur généré par l'import Synel est une date de sortie documentée.
  const iso = notes?.match(/(?:^|\n)Archive Synel · date de sortie déclarée : (\d{4}-\d{2}-\d{2}) · lot [a-f0-9]{16}(?:$|\n)/)?.[1];
  if (!iso) return null;
  const date = new Date(iso + "T12:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso && date >= naissance ? date : null;
}

export function detailDeces(cause: string | null | undefined, note: string | null | undefined): string | undefined {
  const valeur = cause?.trim();
  const libelles: Record<string,string> = { ACCIDENT:"Accident", DIARRHEE:"Diarrhée", GRIPPE:"Grippe", PNEUMONIE:"Pneumonie", METEORISATION:"Météorisation" };
  const causeConnue = valeur && !/^(?:autre|inconnu[e]?|non renseign[ée]e?)$/i.test(valeur) ? (libelles[valeur.toUpperCase()] ?? valeur) : null;
  return [causeConnue ? `Cause renseignée : ${causeConnue}` : null, note?.trim() ? `Précisions de sortie : ${note.trim()}` : null].filter(Boolean).join(" · ") || undefined;
}

export function lireSortieAffichee(animal: AnimalPourSortie, poidsLot?: SaleWeightQuality): SortieAffichee | null {
  const femelle = animal.sexbov === "F";
  const sorti = femelle ? "Sortie" : "Sorti";
  const vendu = femelle ? "Vendue" : "Vendu";
  const decede = femelle ? "Décédée" : "Décédé";
  const s = animal.sortie;
  if (s) {
    const deces = s.type === "MORT";
    const vente = s.type === "ELEVAGE" || s.type === "BOUCHERIE";
    const acheteur = vente ? s.acheteur?.trim() || undefined : undefined;
    const vif = s.poidsVifVente ?? (s.type === "ELEVAGE" && s.modeVente !== "CARCASSE" ? s.poids : null) ?? (s.modeVente === "VIF" ? s.poidsVif : null);
    const carcasse = s.poidsCarcasse ?? (s.type === "BOUCHERIE" && s.modeVente !== "VIF" ? s.poids : null);
    const nature = s.modeVente === "CARCASSE" || (s.modeVente !== "VIF" && s.type === "BOUCHERIE" && carcasse != null) ? "carcasse" as const : "vif" as const;
    const kg = nature === "carcasse" ? carcasse : vif;
    const poidsFinal = vente && kg != null && Number.isFinite(kg) && kg > 0 ? { kg, nature } : undefined;
    const jours = Math.floor(s.date.getTime() / 86400000) - Math.floor(animal.danais.getTime() / 86400000);
    const veau = s.categorieSortie != null ? s.categorieSortie === "VEAU" : animal.categorie != null ? ["VEAU_M", "VEAU_F", "VELLE"].includes(animal.categorie) : jours > 0 && jours < 366;
    const categorieLabel = ({ VEAU: "Veau", GENISSE: "Génisse", VACHE: "Vache", TAUREAU: "Taureau" } as Record<string, string>)[s.categorieSortie ?? ""] ?? (veau ? "Veau" : undefined);
    // Poids par jour de vie, non un GMQ : aucun poids de naissance n’est supposé.
    const poidsJourVieVente = veau && !poidsLot && poidsFinal?.nature === "vif" && jours > 0 ? Math.round(1000 * poidsFinal.kg / jours) : undefined;
    return {
      id: s.id, date: Number.isFinite(s.date.getTime()) ? s.date : null,
      label: deces ? decede : vente ? vendu : sorti,
      titreFrise: deces ? "Décès" : s.type === "ELEVAGE" ? "Vente vif" : s.type === "BOUCHERIE" ? "Sortie boucherie" : s.type === "ENGRAISSEMENT" ? "Sortie pour engraissement" : "Sortie du troupeau",
      detail: deces ? detailDeces(s.causeMortalite,s.notes) : [acheteur ? `Acheteur : ${acheteur}` : null, poidsFinal ? `${poidsLot ? lotWeightLabel(poidsLot) : "Poids de vente"} : ${poidsFinal.kg} kg ${poidsFinal.nature}` : null].filter(Boolean).join(" · ") || undefined,
      source: "cesam", deces, acheteur, poidsFinal, poidsJourVieVente, poidsLot, categorieLabel,
    };
  }
  if (animal.statut === "ACTIF") return null;
  const date = animal.statut === "SORTI" ? lireDateArchive(animal.notes, animal.danais) : null;
  const deces = animal.statut === "MORT";
  return {
    id: "archive", date, label: deces ? decede : animal.statut === "VENDU" ? vendu : sorti,
    titreFrise: deces ? "Décès" : "Sortie du troupeau",
    detail: date ? "Date déclarée dans Synel" : undefined,
    source: date ? "synel" : "statut", deces,
  };
}
