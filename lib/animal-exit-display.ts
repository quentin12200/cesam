type SortieEnregistree = {
  id: string;
  type: string;
  date: Date;
  poidsVifVente?: number | null;
  poidsVif?: number | null;
  poids?: number | null;
  modeVente?: string | null;
};

type AnimalPourSortie = {
  statut: string;
  sexbov: string;
  danais: Date;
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
};

function lireDateArchive(notes: string | null | undefined, naissance: Date): Date | null {
  // Seul le marqueur généré par l'import Synel est une date de sortie documentée.
  const iso = notes?.match(/(?:^|\n)Archive Synel · date de sortie déclarée : (\d{4}-\d{2}-\d{2}) · lot [a-f0-9]{16}(?:$|\n)/)?.[1];
  if (!iso) return null;
  const date = new Date(iso + "T12:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso && date >= naissance ? date : null;
}

export function lireSortieAffichee(animal: AnimalPourSortie): SortieAffichee | null {
  const femelle = animal.sexbov === "F";
  const sorti = femelle ? "Sortie" : "Sorti";
  const vendu = femelle ? "Vendue" : "Vendu";
  const decede = femelle ? "Décédée" : "Décédé";
  const s = animal.sortie;
  if (s) {
    const deces = s.type === "MORT";
    const vente = s.type === "ELEVAGE" || s.type === "BOUCHERIE";
    const poidsVif = s.poidsVifVente ?? s.poidsVif ?? (s.type === "ELEVAGE" && s.modeVente !== "CARCASSE" ? s.poids : null);
    return {
      id: s.id, date: Number.isFinite(s.date.getTime()) ? s.date : null,
      label: deces ? decede : vente ? vendu : sorti,
      titreFrise: deces ? "Décès" : s.type === "ELEVAGE" ? "Vente vif" : s.type === "BOUCHERIE" ? "Sortie boucherie" : s.type === "ENGRAISSEMENT" ? "Sortie pour engraissement" : "Sortie du troupeau",
      detail: !deces && poidsVif != null && poidsVif > 0 ? `Poids vif de vente : ${poidsVif} kg` : undefined,
      source: "cesam", deces,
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
