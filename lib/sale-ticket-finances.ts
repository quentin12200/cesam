import { billedKeys, billedValuesByAnimal, type BilledTicket } from "./sale-ticket-summary.ts";
import type { SaleTicket, TicketMode } from "./sale-tickets.ts";

export function saleTicketsWithBilled(
  tickets: SaleTicket[], groups: ReadonlyMap<string, string>, records: ReadonlyMap<string, BilledTicket>,
) {
  return tickets.map(ticket => {
    const record = records.get(groups.get(ticket.lignes[0]?.id ?? "") ?? "");
    const currentIds = new Set(ticket.lignes.map(line => line.id));
    const billedStale = !!record?.rows.length && (
      record.ids.length !== currentIds.size ||
      new Set(record.ids).size !== currentIds.size ||
      record.ids.some(id => !currentIds.has(id))
    );
    return { ...ticket, billed: record?.rows, billedStale };
  });
}

export type BilledSaleLine = {
  mode: TicketMode;
  averageKg: number;
  price: number | null;
  totalHT: number | null;
};

export function billedSalesById(tickets: ReturnType<typeof saleTicketsWithBilled>) {
  const values = new Map<string, BilledSaleLine>();
  for (const ticket of tickets) {
    const rows = ticket.billed ?? [];
    const keys = new Set(rows.map(row => row?.key));
    if (keys.size !== rows.length || rows.some(row => !row
      || !billedKeys.some(key => key === row.key)
      || !Number.isFinite(row.poids) || row.poids <= 0
      || (row.prix !== null && (!Number.isFinite(row.prix) || row.prix < 0
        || !Number.isSafeInteger(Math.round(row.poids * row.prix * 100)))))) continue;
    const billed = billedValuesByAnimal(rows, ticket.lignes, ticket.billedStale);
    for (const line of ticket.lignes) {
      const value = billed.get(line.id);
      if (value) values.set(line.id, { mode: line.mode, ...value });
    }
  }
  return values;
}

export function shownSaleAmount(
  sale: { prixDefinitifHT: number | null; prixPrevuHT: number | null },
  billed: BilledSaleLine | null | undefined,
) {
  return billed?.totalHT ?? sale.prixDefinitifHT ?? sale.prixPrevuHT;
}
