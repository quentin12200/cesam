import type { Building, Plan, Project } from "./placements";

export type SharedPlan = { version: 1; plan: Plan; projects: Project[] };
type SavedAnimal = Pick<Plan["animals"][number], "id" | "databaseId" | "place" | "independent" | "dam">;

function placements(plan: Plan): SavedAnimal[] {
  return plan.animals.map(({ id, databaseId, place, independent, dam }) => ({ id, databaseId, place, independent, dam }));
}
export function snapshot(plan: Plan, projects: Project[]): SharedPlan {
  return {
    version: 1,
    plan: { buildings: plan.buildings, animals: placements(plan).filter(a => a.place || a.independent).map(a => ({ ...a, kind: "Vache" })) },
    projects: projects.map(project => ({
      id: project.id, name: project.name, moves: project.moves,
      base: { buildings: project.base.buildings, animals: placements(project.base).map(a => ({ ...a, kind: "Vache" })) },
    })),
  };
}
export function restoreHerd(saved: Plan, animals: Plan["animals"]): Plan {
  const prior = new Map(saved.animals.map(a => [a.databaseId, a]));
  const valid = new Set(saved.buildings.flatMap(b => [b.id, ...b.zones.filter(z => z.kind !== "couloir").map(z => z.id)]));
  return { buildings: saved.buildings, animals: animals.map(animal => {
    const placement = prior.get(animal.databaseId);
    return {
      ...animal,
      place: !animal.mother && placement?.place && valid.has(placement.place) ? placement.place : undefined,
      independent: animal.mother ? undefined : placement?.independent,
    };
  }) };
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,120}$/.test(v) && !["__proto__", "constructor", "prototype"].includes(v);
const array = (v: unknown, limit: number): v is unknown[] => Array.isArray(v) && v.length <= limit;
const text = (v: unknown, limit: number): v is string => typeof v === "string" && v.length <= limit;
const integer = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
function isBuilding(v: unknown): v is Building {
  return object(v) && id(v.id) && text(v.name, 200) && (v.kind === undefined || v.kind === "prairie" || v.kind === "batiment")
    && array(v.zones, 300) && v.zones.every(z => object(z) && id(z.id)
      && text(z.name, 200) && (z.kind === "case" || z.kind === "couloir" || z.kind === "veaux")
      && integer(z.column, 1, 200) && integer(z.row, 1, 200) && integer(z.width, 1, 200) && integer(z.height, 1, 200)
      && integer(z.capacity, 0, 10000) && typeof z.bull === "boolean" && (z.parent === "" || id(z.parent)));
}
function isPlan(v: unknown): v is Plan {
  return object(v) && array(v.buildings, 60) && v.buildings.length > 0 && v.buildings.every(isBuilding)
    && array(v.animals, 12000) && v.animals.every(a => object(a) && id(a.id) && id(a.databaseId)
      && (a.place === undefined || id(a.place)) && (a.dam === undefined || id(a.dam))
      && (a.independent === undefined || typeof a.independent === "boolean"));
}
export function readSnapshot(v: unknown): SharedPlan | null {
  if (!object(v) || v.version !== 1 || !isPlan(v.plan) || !array(v.projects, 50)
    || !v.projects.every(p => object(p) && id(p.id) && text(p.name, 200) && isPlan(p.base) && object(p.moves)
      && Object.keys(p.moves).length <= 12000 && Object.entries(p.moves).every(([key, m]) => id(key)
        && object(m) && (m.target === null || id(m.target)) && typeof m.wean === "boolean"))) return null;
  return snapshot(v.plan, v.projects as Project[]);
}
