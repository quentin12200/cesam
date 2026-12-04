import test from "node:test";
import assert from "node:assert/strict";
import { groupSaleTickets, parseTicketValue, ticketAmountsPatch } from "./sale-tickets.ts";

const source = {
  id: "s1", type: "ELEVAGE", date: new Date("2026-12-04"), acheteur: "Marchand A", modeVente: "VIF",
  poids: null, poidsVifVente: null, poidsCarcasse: null, prixKilo: null, prixKgVif: null, prixKgCarcasse: null,
  updatedAt: new Date("2026-12-04"), animal: { nutrav: "100", nobovi: null },
};

test("une date et un marchand donnent un ticket, indépendamment de la casse et des espaces", () => {
  const tickets = groupSaleTickets([
    source,
    { ...source, id: "s2", acheteur: " marchand  A ", poidsVifVente: 350 },
    { ...source, id: "s3", date: new Date("2026-12-03") },
    { ...source, id: "s4", acheteur: "Marchand B" },
    { ...source, id: "s5", type: "MORT" },
  ]);
  assert.equal(tickets.length, 3);
  assert.deepEqual(tickets.find(t => t.lignes.length === 2)?.lignes.map(l => [l.id, l.poids, l.prix]), [["s1", null, null], ["s2", 350, null]]);
});

test("les marchands non renseignés ne sont pas regroupés par erreur", () => {
  assert.equal(groupSaleTickets([{ ...source, acheteur: null }, { ...source, id: "s2", acheteur: " " }]).length, 2);
});

test("le ticket accepte un poids seul ou un prix seul, sans effacer le champ non envoyé", () => {
  assert.deepEqual(ticketAmountsPatch(source, { poids: 350 }), { poids: 350, poidsVifVente: 350, prixPrevuHT: null });
  assert.deepEqual(ticketAmountsPatch({ ...source, poidsVifVente: 350 }, { prix: 6 }), { prixKilo: 6, prixKgVif: 6, prixPrevuHT: 2100 });
  assert.deepEqual(ticketAmountsPatch({ ...source, modeVente: "CARCASSE", prixKgCarcasse: 5.2 }, { poids: 200 }),
    { poids: 200, poidsCarcasse: 200, prixPrevuHT: 1040 });
});

test("les nombres au format français sont acceptés sans transformer une case vide en zéro", () => {
  assert.equal(parseTicketValue("5,20", "prix"), 5.2);
  assert.equal(parseTicketValue("", "prix"), null);
  assert.equal(parseTicketValue("0", "poids"), null);
  assert.equal(parseTicketValue("-5", "prix"), null);
});
