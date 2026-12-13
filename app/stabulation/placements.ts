export type Zone = {
  id: string;
  name: string;
  kind: "case" | "couloir" | "veaux";
  width: number;
  row: number;
  column: number;
  height: number;
  capacity: number;
  bull: boolean;
  parent: string;
};

export type Building = { id: string; name: string; zones: Zone[]; kind?: "prairie" | "batiment" };
export type Animal = { id: string; kind: "Vache" | "Taureau" | "Veau" | "Génisse"; due?: string; confirmedEmpty?: boolean; confirmedPregnant?: boolean; finishing?: "A_ENGRAISSER" | "ENGRAISSEMENT"; place?: string; mother?: string; dam?: string; databaseId: string; name?: string; independent?: boolean; age?: string; weaning?: "nonSevres" | "aSevrer" };
export type Plan = { buildings: Building[]; animals: Animal[] };

export type Placement = { target: string | null; wean: boolean };
export type Project = { id: string; name: string; base: Plan; moves: Record<string, Placement> };

export function location(animal: Animal, plan: Plan) {
  if (animal.place) return animal.place;
  const dam = animal.mother ?? (animal.kind === "Veau" && !animal.weaning && !animal.independent ? animal.dam : undefined);
  const place = dam ? plan.animals.find(item => item.id === dam)?.place : undefined;
  if (!animal.mother || !place) return place;
  const building = plan.buildings.find(site => site.zones.some(box => box.id === place && box.kind === "case"));
  return building?.zones.find(box => box.kind === "veaux" && box.parent === place)?.id ?? place;
}

export function matchesAnimalSearch(animal: Pick<Animal, "id" | "name">, query: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const term = normalize(query);
  return normalize(animal.id).includes(term) || !!animal.name && normalize(animal.name).includes(term);
}

export function bullsFirst(items: readonly Animal[]): Animal[] {
  return items.filter(item => item.kind === "Taureau").concat(items.filter(item => item.kind !== "Taureau"));
}

export function animalsAwaitingDistribution(plan: Plan, building: Building) {
  return building.kind === "prairie" ? [] : plan.animals.filter(animal => location(animal, plan) === building.id);
}

export function prepareMovements(plan: Plan, ids: readonly string[], target: string | null): Record<string, Placement> {
  const members = new Set(ids);
  const calfBox = plan.buildings.some(site => site.zones.some(box => box.id === target && box.kind === "veaux"));
  return Object.fromEntries(plan.animals.flatMap(animal => {
    if (!members.has(animal.id) || (animal.place ?? null) === target ||
        (animal.mother && members.has(animal.mother))) return [];
    const wean = animal.kind === "Veau" && Boolean(animal.weaning) && (Boolean(animal.mother) || calfBox);
    return [[animal.id, { target, wean }]];
  }));
}

export function isAwaitingCalfMove(animal: Animal, plan: Plan) {
  if (animal.kind !== "Veau" || animal.weaning || !animal.dam) return false;
  const motherPlace = plan.animals.find(item => item.id === animal.dam)?.place;
  return Boolean(motherPlace && location(animal, plan) === motherPlace);
}

export function applyPlacements(plan: Plan, moves: Record<string, Placement>): Plan {
  return {
    ...plan,
    animals: plan.animals.map(animal => {
      const move = moves[animal.id];
      if (!move) return animal;
      return {
        ...animal,
        place: move.target ?? undefined,
        independent: true,
        ...(move.wean ? { mother: undefined, weaning: undefined } : {}),
      };
    }),
  };
}

export function projectPlan(project: Project, live: Plan): Plan {
  const snapshot = new Map(project.base.animals.map(animal => [animal.id, animal]));
  return applyPlacements({
    buildings: project.base.buildings,
    animals: live.animals.flatMap(animal => {
      const original = snapshot.get(animal.id);
      if (!original || original.databaseId !== animal.databaseId) return [];
      return [{
        ...animal,
        place: animal.mother ? undefined : original.place,
        independent: original.independent,
      }];
    }),
  }, project.moves);
}

export function validatePlacements(plan: Plan, moves: Record<string, Placement>, base?: Plan): string | undefined {
  const current = new Map(plan.animals.map(animal => [animal.id, animal]));
  const original = base ? new Map(base.animals.map(animal => [animal.id, animal])) : null;
  const next = applyPlacements(plan, moves);
  const targets = new Set<string>();

  for (const [id, move] of Object.entries(moves)) {
    const animal = current.get(id);
    const previous = original?.get(id);
    if (!animal || (original && (!previous || previous.databaseId !== animal.databaseId ||
        previous.place !== animal.place || previous.independent !== animal.independent ||
        (previous.dam && plan.animals.find(item => item.id === previous.dam)?.place !==
          base?.animals.find(item => item.id === previous.dam)?.place)))) {
      return "La situation de l’animal " + id + " a changé. Vérifie le plan actuel avant de créer un nouveau projet.";
    }
    if (animal.mother && !move.wean) return "Le veau " + id + " est encore avec sa mère.";
    if (move.wean && animal.kind !== "Veau") return "La catégorie de l’animal " + id + " a changé.";
    if (!move.target) {
      if (move.wean) return "Choisis une destination pour le veau " + id + " avant de le sevrer.";
      continue;
    }
    if (move.wean && plan.animals.find(item => item.id === animal.dam)?.place === move.target &&
        next.animals.find(item => item.id === animal.dam)?.place === move.target) {
      return "Choisis un box différent de celui de la mère.";
    }
    const zone = plan.buildings.flatMap(site => site.zones).find(box => box.id === move.target);
    if (!zone && plan.buildings.some(site => site.id === move.target)) continue;
    if (!zone || zone.kind === "couloir") return "La destination de l’animal " + id + " n’existe plus.";
    if (zone.kind === "veaux" && (animal.kind !== "Veau" || (animal.weaning && !move.wean))) {
      return "Ce box accueille les veaux sevrés et les veaux qui suivent leur mère.";
    }
    targets.add(move.target);
  }

  for (const target of targets) {
    const zone = plan.buildings.flatMap(site => site.zones).find(box => box.id === target)!;
    const occupants = next.animals.filter(animal => !animal.mother && location(animal, next) === target);
    if (occupants.filter(animal => animal.kind === "Taureau").length > Number(zone.bull)) {
      return "Pas assez de places pour les taureaux dans la case de destination.";
    }
    // Les anciens coins à veaux étaient enregistrés avec une capacité de zéro.
    if (!(zone.kind === "veaux" && zone.capacity === 0) && occupants.length > zone.capacity + Number(zone.bull)) {
      return "La capacité de la case de destination est dépassée.";
    }
  }
}

export const finishingInfo = {
  A_ENGRAISSER: { code: "AE", label: "À engraisser", color: "bg-amber-50 text-amber-950 border-amber-700 border-dashed" },
  ENGRAISSEMENT: { code: "E", label: "En engraissement", color: "bg-amber-900 text-white border-amber-900" },
} as const;

export type AnimalCategory = "depassees" | "imminentes" | "gestantes" | "confirmation" | "vides" | "aSevrer" | "nonSevres" | "sevres" | "taureaux";

export function daysUntilDue(due: string, now = new Date()) {
  return Math.round((Date.parse(due) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

export function animalCategory(item: Animal, now = new Date()): AnimalCategory {
  if (item.kind === "Taureau") return "taureaux";
  if (item.kind === "Veau") return item.weaning ?? "sevres";
  if (item.confirmedEmpty) return "vides";
  if (item.due && Number.isFinite(Date.parse(item.due))) {
    const days = daysUntilDue(item.due, now);
    return days < 0 ? "depassees" : days <= 7 ? "imminentes" : "gestantes";
  }
  return item.confirmedPregnant ? "gestantes" : "confirmation";
}
