import type { CategorieAnimal } from "./utils";

export function isStabulationCalf(
  category: CategorieAnimal,
  withMother: boolean,
): boolean {
  return category === "VEAU_M" || category === "VELLE" ||
    (category === "PRESELECTION_GENISSE" && withMother);
}
