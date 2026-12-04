import test from "node:test";
import assert from "node:assert/strict";
import { ticketLineAmounts, ticketProgress, type DemoTicket } from "./lab-sale-ticket.ts";
const ticket: DemoTicket = {
  id: "test", date: "2026-12-04", marchand: "Fictif", source: "ferme", poidsMarchand: "net",
  deduction: 3, prixCommun: "5,20", lignes: [{ animal: "9101", prix: "", poids: "400" }, { animal: "9102", prix: "6,00", poids: "" }],
};
test("une déduction de 3 % donne 388 kg facturés pour 400 kg pesés", () => {
  assert.deepEqual(ticketLineAmounts(ticket, ticket.lignes[0]), { poidsFacture: 388, prix: 5.2, montant: 2017.6 });
});
test("un poids marchand net ne subit jamais de deuxième déduction", () => {
  assert.equal(ticketLineAmounts({ ...ticket, source: "marchand" }, ticket.lignes[0]).poidsFacture, 400);
  assert.equal(ticketLineAmounts({ ...ticket, source: "marchand", poidsMarchand: "brut", deduction: 2 }, ticket.lignes[0]).poidsFacture, 392);
});
test("un lot incomplet n’invente pas de montant et accepte un prix différent par veau", () => {
  assert.deepEqual(ticketProgress(ticket), { manque: 1, cents: 201760 });
  assert.equal(ticketLineAmounts(ticket, { ...ticket.lignes[1], poids: "350" }).prix, 6);
});
