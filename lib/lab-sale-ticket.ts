export type TicketRow = { animal: string; poids: string; prix: string };
export type DemoTicket = {
  id: string;
  marchand: string;
  date: string;
  source: "ferme" | "marchand";
  poidsMarchand: "net" | "brut";
  deduction: 0 | 2 | 3;
  prixCommun: string;
  lignes: TicketRow[];
};

export function ticketNumber(value: string) {
  const clean = value.trim().replace(",", ".");
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(clean)) return null;
  const parsed = Number(clean);
  return parsed > 0 ? parsed : null;
}

export function ticketLineAmounts(ticket: DemoTicket, row: TicketRow) {
  const brut = ticketNumber(row.poids);
  const deduction = ticket.source === "marchand" && ticket.poidsMarchand === "net" ? 0 : ticket.deduction;
  const poidsFacture = brut === null ? null : Math.round(brut * (100 - deduction)) / 100;
  const prix = ticketNumber(row.prix.trim() ? row.prix : ticket.prixCommun);
  return { poidsFacture, prix, montant: prix === null || poidsFacture === null ? null : Math.round(prix * poidsFacture * 100) / 100 };
}

export function ticketProgress(ticket: DemoTicket) {
  return ticket.lignes.reduce(({ manque, cents }, row) => {
    const { montant } = ticketLineAmounts(ticket, row);
    return montant === null ? { manque: manque + 1, cents } : { manque, cents: cents + Math.round(montant * 100) };
  }, { manque: 0, cents: 0 });
}
