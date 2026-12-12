export type SummaryLine = { poids: number | null; prix: number | null };
export function saleTicketSummary(lines: SummaryLine[]) {
  const weighed = lines.filter(l => l.poids !== null);
  const priced = weighed.filter(l => l.prix !== null);
  const totalKg = weighed.reduce((sum, l) => sum + l.poids!, 0);
  const pricedKg = priced.reduce((sum,l) => sum + l.poids!, 0);
  const cents = priced.reduce((sum,l) => sum + Math.round(l.poids! * l.prix! * 100), 0);
  return { count:lines.length, weighed:weighed.length, priced:priced.length, totalKg,
    averageKg:weighed.length ? totalKg/weighed.length : null, totalHT:cents/100,
    weightedPrice:pricedKg ? cents/100/pricedKg : null };
}

export type BilledGroup = { key: string; poids: number; prix: number | null };
export const billedKeys = ["lot-VIF","lot-CARCASSE","M-VIF","F-VIF","M-CARCASSE","F-CARCASSE"] as const;
export type BilledTicket = { ids: string[]; rows: BilledGroup[] };
export function billedRecordFits(rows: BilledGroup[], lines: {sexe:string|null;mode:string|null}[]) {
  return rows.every(row => {
    const [group,mode] = row.key.split("-");
    return lines.some(l=>l.mode===mode && (group==="lot" || l.sexe===group)) &&
      (group!=="lot" || !rows.some(r=>r.key!==row.key && r.key.endsWith("-"+mode)));
  });
}
export function billedSummary(row: BilledGroup, count: number) {
  return { averageKg: count ? row.poids/count : null, totalHT: row.prix===null ? null : Math.round(row.poids*row.prix*100)/100 };
}

/** Billed values shown alongside individual sale entries. */
export function billedValuesByAnimal(
  groups: BilledGroup[],
  lines: {id:string; sexe:string|null; mode:string|null}[],
  stale: boolean,
) {
  const result = new Map<string, { averageKg: number; price: number | null }>();
  if (stale || !billedRecordFits(groups, lines)) return result;
  for (const {key, poids, prix} of groups) {
    const [group, mode] = key.split("-");
    const matches = lines.filter(l => l.mode === mode && (group === "lot" || l.sexe === group));
    if (!matches.length) continue;
    const values = { averageKg: poids / matches.length, price: prix };
    for (const l of matches) result.set(l.id, values);
  }
  return result;
}
