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
function billedTotalCents({ poids, prix }: BilledGroup) {
  return prix === null ? null : Math.round(poids * prix * 100);
}

export function billedSummary(row: BilledGroup, count: number) {
  const cents = billedTotalCents(row);
  return { averageKg: count ? row.poids/count : null, totalHT: cents === null ? null : cents / 100 };
}

type BilledAnimal = { averageKg: number; price: number | null; totalHT: number | null };

export function ticketTotals<Mode extends string>(
  lines: (SummaryLine & { id: string; mode: Mode })[],
  billed: ReadonlyMap<string, BilledAnimal>,
) {
  const weights = new Map<Mode, number>();
  let cents = 0;
  let priced = 0;
  for (const line of lines) {
    const billedLine = billed.get(line.id);
    const poids = billedLine?.averageKg ?? line.poids;
    if (poids !== null) weights.set(line.mode, (weights.get(line.mode) ?? 0) + poids);

    const enteredAmount = line.poids === null || line.prix === null ? null : line.poids * line.prix;
    const amount = billedLine ? billedLine.totalHT : enteredAmount;
    if (amount === null) continue;
    cents += Math.round(amount * 100);
    priced++;
  }
  return { totalHT: priced ? cents / 100 : null, priced, weights };
}

/** Billed values shown alongside individual sale entries. */
export function billedValuesByAnimal(
  groups: BilledGroup[],
  lines: {id:string; sexe:string|null; mode:string|null}[],
  stale: boolean,
) {
  const result = new Map<string, BilledAnimal>();
  if (stale || !billedRecordFits(groups, lines)) return result;
  for (const row of groups) {
    const [group, mode] = row.key.split("-");
    const matches = lines.filter(l => l.mode === mode && (group === "lot" || l.sexe === group));
    if (!matches.length) continue;
    const averageKg = row.poids / matches.length;
    const cents = billedTotalCents(row);
    const centsPerAnimal = cents === null ? 0 : Math.floor(cents / matches.length);
    const remainingCents = cents === null ? 0 : cents % matches.length;
    // Distribute the rounding remainder in the ticket's line order.
    matches.forEach((line, index) => {
      const totalHT = cents === null ? null : (centsPerAnimal + (index < remainingCents ? 1 : 0)) / 100;
      result.set(line.id, { averageKg, price: row.prix, totalHT });
    });
  }
  return result;
}
