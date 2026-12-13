// Repères visuels et comptages du tableau Troupeau.
// Fichier pur (sans base) : utilisable côté serveur, côté client et dans les tests.

import { CATEGORIES_LABELS, getCategorie, type CategorieAnimal } from "./utils.ts";
import { filtrerAnimauxParCategorie, type AnimalCategorieFilterable } from "./troupeau-category-filter.ts";
import { TROUPEAU_REPRODUCTION_OPTIONS, type TroupeauReproductionFilter } from "./troupeau-filters.ts";
import type { EtatReproductionTroupeau } from "./troupeau-reproduction.ts";
import { shouldDisplayNonWeaned } from "./troupeau-display.ts";

// ── Composition du troupeau ────────────────────────────────────────────────
// Familles, teintes de la palette catégorielle validée (ordre fixe,
// vérifié avec le validateur de la skill dataviz sur fond blanc). Une couleur
// est toujours accompagnée de son libellé et de son nombre.
export const FAMILLES_TROUPEAU = [
  { id: "vaches", label: "Vaches", couleur: "#257de0", categories: ["VACHE"] },
  { id: "genisses", label: "Génisses", couleur: "#f47230", categories: ["GRANDE_GENISSE", "MOYENNE_GENISSE", "PETITE_GENISSE", "PRESELECTION_GENISSE"] },
  { id: "velles", label: "Velles", couleur: "#00b894", categories: ["VELLE"] },
  { id: "males", label: "Veaux et taureaux", couleur: "#f2a600", categories: ["VEAU_M", "TAUREAU"] },
  { id: "a-engraisser", label: "À engraisser", couleur: "#ee7fac", categories: ["A_ENGRAISSER"] },
  { id: "engraissement", label: "À l’engraissement", couleur: "#9756ad", categories: ["ENGRAISSEMENT"] },
] as const satisfies readonly { id: string; label: string; couleur: string; categories: readonly CategorieAnimal[] }[];

export type FamilleTroupeau = (typeof FAMILLES_TROUPEAU)[number];

export const ORDRE_CATEGORIES: CategorieAnimal[] = FAMILLES_TROUPEAU.flatMap((famille) => [...famille.categories]);

export function familleDeCategorie(categorie: CategorieAnimal): FamilleTroupeau {
  return FAMILLES_TROUPEAU.find((famille) => (famille.categories as readonly string[]).includes(categorie)) ?? FAMILLES_TROUPEAU[0];
}

// ── État de reproduction ───────────────────────────────────────────────────
// Mêmes teintes que les badges du tableau (REPRO_COLORS) : un liseré à gauche
// de chaque ligne ou carte permet de lire le troupeau d'un coup d'œil.
export const REPRO_LISERE: Record<EtatReproductionTroupeau, string> = {
  VERT: "border-l-emerald-500",
  ROSE: "border-l-orange-500",
  DEPASSE: "border-l-red-800",
  INCONNU: "border-l-slate-300",
  JAUNE: "border-l-amber-400",
  GRIS: "border-l-slate-300",
  ROUGE: "border-l-rose-400",
  REPOS: "border-l-sky-400",
};

export const REPRO_BARRE: Record<EtatReproductionTroupeau, string> = {
  VERT: "bg-emerald-500",
  ROSE: "bg-orange-500",
  DEPASSE: "bg-red-800",
  INCONNU: "bg-slate-300",
  JAUNE: "bg-amber-400",
  GRIS: "bg-slate-300",
  ROUGE: "bg-rose-400",
  REPOS: "bg-sky-400",
};

// ── Comptages (facettes) ───────────────────────────────────────────────────
// Chaque nombre affiché est exactement le nombre d'animaux obtenus en cliquant
// dessus : on applique les filtres actuels, en remplaçant celui qu'on compte.

export type FacetteRepro = TroupeauReproductionFilter;
export const FACETTES_REPRO = TROUPEAU_REPRODUCTION_OPTIONS.map(({ value }) => value);

export interface AnimalFacette extends AnimalCategorieFilterable {
  sevreFait: boolean;
}

export interface FiltresLocaux {
  categorie?: string;
  sevrage?: string;
}

export interface FacettesTroupeau {
  familles: { id: FamilleTroupeau["id"]; label: string; couleur: string; total: number }[];
  categories: { categorie: CategorieAnimal; label: string; couleur: string; total: number }[];
  repro: Record<FacetteRepro, number>;
  sante: number;
  nonSevres: number;
}

function appliquerLocaux<T extends AnimalFacette>(animaux: T[], filtres: FiltresLocaux, now: Date): T[] {
  const parCategorie = filtrerAnimauxParCategorie(animaux, filtres.categorie);
  if (filtres.sevrage !== "NON_SEVRE" && filtres.sevrage !== "SEVRE") return parCategorie;
  return parCategorie.filter((animal) => {
    const nonSevre = shouldDisplayNonWeaned(animal.danais, animal.sevreFait, now);
    return filtres.sevrage === "NON_SEVRE" ? nonSevre : !nonSevre;
  });
}

/**
 * @param listes.sansCategorie animaux répondant aux filtres de la base, sans sexe ni catégorie
 * @param listes.parRepro      animaux répondant aux filtres, avec chaque valeur de reproduction
 * @param listes.sante         animaux répondant aux filtres, avec « en traitement / problème »
 * @param listes.vue           animaux répondant aux filtres de la base (vue actuelle)
 * @param filtres              filtres appliqués localement (catégorie, sevrage)
 */
export function compterFacettes(
  listes: {
    sansCategorie: AnimalFacette[];
    parRepro: Record<FacetteRepro, AnimalFacette[]>;
    sante: AnimalFacette[];
    vue: AnimalFacette[];
  },
  filtres: FiltresLocaux,
  now = new Date(),
): FacettesTroupeau {
  const composition = appliquerLocaux(listes.sansCategorie, { sevrage: filtres.sevrage }, now);
  const parCategorie = new Map<CategorieAnimal, number>();
  for (const animal of composition) {
    const categorie = getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie);
    parCategorie.set(categorie, (parCategorie.get(categorie) ?? 0) + 1);
  }

  const repro = Object.fromEntries(
    FACETTES_REPRO.map((valeur) => [valeur, appliquerLocaux(listes.parRepro[valeur], filtres, now).length]),
  ) as Record<FacetteRepro, number>;

  return {
    familles: FAMILLES_TROUPEAU.map((famille) => ({
      id: famille.id,
      label: famille.label,
      couleur: famille.couleur,
      total: famille.categories.reduce((somme, categorie) => somme + (parCategorie.get(categorie) ?? 0), 0),
    })),
    categories: ORDRE_CATEGORIES.map((categorie) => ({
      categorie,
      label: CATEGORIES_LABELS[categorie],
      couleur: familleDeCategorie(categorie).couleur,
      total: parCategorie.get(categorie) ?? 0,
    })),
    repro,
    sante: appliquerLocaux(listes.sante, filtres, now).length,
    nonSevres: appliquerLocaux(listes.vue, { ...filtres, sevrage: "NON_SEVRE" }, now).length,
  };
}
