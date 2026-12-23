import type { Prisma } from "@prisma/client";
/** Identical eligible animals in the identification module and Ma journée. */
export function animauxABouclerWhere(now: Date): Prisma.AnimalWhereInput {
  const cutoff=new Date(now);
  cutoff.setFullYear(cutoff.getFullYear()-1);
  return {statut:"ACTIF",boucleFaite:false,danais:{gt:cutoff},velageVeau:{isNot:null}};
}
