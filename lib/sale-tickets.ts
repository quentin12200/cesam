export type TicketMode = "VIF" | "CARCASSE";
export type SaleSource = {
  id: string; type: string; date: Date | string; acheteur: string | null; modeVente: string | null;
  poids: number | null; poidsVifVente: number | null; poidsCarcasse: number | null;
  prixKilo: number | null; prixKgVif: number | null; prixKgCarcasse: number | null;
};

export function saleTicketMode(sale: SaleSource): TicketMode | null {
  if (sale.type !== "ELEVAGE" && sale.type !== "BOUCHERIE") return null;
  return sale.modeVente === "CARCASSE" || (sale.modeVente !== "VIF" && sale.type === "BOUCHERIE") ? "CARCASSE" : "VIF";
}

export function saleTicketIdentity(sale: SaleSource) {
  const date = new Date(sale.date).toISOString().slice(0, 10);
  const merchant = sale.acheteur?.trim().replace(/\s+/g, " ") || null;
  return {
    key: JSON.stringify(merchant ? [date, merchant.normalize("NFC").toLocaleLowerCase("fr")] : [date, null, sale.id]),
    date,
    merchant,
  };
}

export function saleTicketValues(sale: SaleSource) {
  const mode = saleTicketMode(sale);
  const weight = (mode === "CARCASSE" ? sale.poidsCarcasse : sale.poidsVifVente) ?? sale.poids;
  const price = (mode === "CARCASSE" ? sale.prixKgCarcasse : sale.prixKgVif) ?? sale.prixKilo;
  return {
    poids: weight !== null && Number.isFinite(weight) && weight > 0 ? weight : null,
    prix: price !== null && Number.isFinite(price) && price >= 0 ? price : null,
  };
}

export type TicketLine = ReturnType<typeof saleTicketValues> & {
  id: string; numero: string; nom: string | null; version: string; mode: TicketMode;
};
export type SaleTicket = ReturnType<typeof saleTicketIdentity> & { lignes: TicketLine[] };

export function groupSaleTickets(sales: (SaleSource & { updatedAt: Date; animal: { nutrav: string; nobovi: string | null } })[]): SaleTicket[] {
  const tickets = new Map<string, SaleTicket>();
  for (const sale of sales) {
    const mode = saleTicketMode(sale);
    if (!mode) continue;
    const identity = saleTicketIdentity(sale);
    const ticket = tickets.get(identity.key) ?? { ...identity, lignes: [] };
    ticket.lignes.push({
      id: sale.id, numero: sale.animal.nutrav, nom: sale.animal.nobovi,
      version: sale.updatedAt.toISOString(), mode, ...saleTicketValues(sale),
    });
    tickets.set(identity.key, ticket);
  }
  return [...tickets.values()].sort((a, b) => b.date.localeCompare(a.date)).map(t => ({
    ...t, lignes: t.lignes.sort((a, b) => a.numero.localeCompare(b.numero, "fr", { numeric: true })),
  }));
}

export function parseTicketValue(value: unknown, kind: "poids" | "prix"): number | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().replace(",", ".");
  if (!(kind === "poids" ? /^\d{1,6}(?:\.\d{1,3})?$/ : /^\d{1,6}(?:\.\d{1,2})?$/).test(clean)) return null;
  const number = Number(clean);
  return kind === "poids" && number === 0 ? null : number;
}

export function ticketAmountsPatch(sale: SaleSource, changes: { poids?: number; prix?: number }) {
  const mode = saleTicketMode(sale);
  if (!mode) return null;
  const existing = saleTicketValues(sale);
  const poids = changes.poids ?? existing.poids;
  const prix = changes.prix ?? existing.prix;
  return {
    ...(changes.poids !== undefined ? { poids, ...(mode === "VIF" ? { poidsVifVente: poids } : { poidsCarcasse: poids }) } : {}),
    ...(changes.prix !== undefined ? { prixKilo: prix, ...(mode === "VIF" ? { prixKgVif: prix } : { prixKgCarcasse: prix }) } : {}),
    prixPrevuHT: poids === null || prix === null ? null : Math.round(poids * prix * 100) / 100,
  };
}
