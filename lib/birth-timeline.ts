type ConditionNaissance = {
  id: string;
  qualificatif: string;
  sousType: string | null;
  notes: string | null;
  jumeaux: boolean;
  nombreVeaux: number;
};

const conditions: Record<string, string> = {
  NORMAL: "Vêlage normal",
  DIFFICILE: "Vêlage difficile",
  MORT_NEE: "Vêlage avec mort-né",
  MORT_NE: "Vêlage avec mort-né",
};
const precisions: Record<string, string> = {
  SEULE: "Vache seule",
  ASSISTEE: "Assistée",
  MAUVAIS_POSITIONNEMENT: "Mauvais positionnement",
  GROS_VEAU: "Gros veau",
  VACHE_NON_PREPAREE: "Vache non préparée",
  CESARIENNE: "Césarienne",
};

// Les relations de naissance identifient le veau, jamais son seul numéro de travail.
// Si plusieurs vêlages différents lui sont liés, ne pas choisir arbitrairement.
export function detailNaissanceFrise(liens: (ConditionNaissance | null | undefined)[]): string | undefined {
  const uniques = new Map(liens.flatMap(v => v ? [[v.id, v] as const] : []));
  if (uniques.size !== 1) return undefined;
  const v = [...uniques.values()][0];
  const condition = conditions[v.qualificatif];
  const precision = condition && v.sousType ? precisions[v.sousType] : undefined;
  const note = v.notes?.trim();
  const remarque = note && !/^Historique Synel\s*·/i.test(note) ? note : undefined;
  return [condition, precision, v.jumeaux || v.nombreVeaux > 1 ? "Naissance multiple" : undefined, remarque].filter(Boolean).join(" · ") || undefined;
}
