import test from "node:test";
import assert from "node:assert/strict";
import { billedSalesById, saleTicketsWithBilled, shownSaleAmount } from "./sale-ticket-finances.ts";
import type { BilledGroup } from "./sale-ticket-summary.ts";
import type { SaleTicket } from "./sale-tickets.ts";

const lines: SaleTicket["lignes"] = Array.from({ length: 12 }, (_, i) => ({
  id: String(i), numero: String(9000 + i), nom: null, sexe: i < 8 ? "M" : "F",
  version: "1", mode: "VIF", poids: i === 0 ? 472 : null, prix: null,
}));
const ticket: SaleTicket = { key: "t", date: "2026-10-13", merchant: "Essai", lignes: lines };
const ids = lines.map(l => l.id);
const membership = new Map(ids.map(id => [id, "lot-1"]));
const bordereau: BilledGroup[] = [
  { key: "M-VIF", poids: 3371, prix: 5.2 },
  { key: "F-VIF", poids: 1624, prix: 4.8 },
];
const individual = { prixDefinitifHT: 1600, prixPrevuHT: 1500 };

function project(rows: BilledGroup[], savedIds = ids) {
  return billedSalesById(saleTicketsWithBilled(
    [ticket], membership, new Map([["lot-1", { ids: savedIds, rows }]]),
  ));
}

test("les veaux et le CA reprennent le bordereau exact, sans doubler les montants individuels", () => {
  const values = project(bordereau);
  const sum = (subset: typeof lines) => subset.reduce((total, l) =>
    total + Math.round(100 * (shownSaleAmount(individual, values.get(l.id)) ?? 0)), 0);
  assert.equal(sum(lines.slice(0, 8)), 1752920);
  assert.equal(sum(lines.slice(8)), 779520);
  assert.equal(sum(lines), 2532440);
  assert.equal(values.get("0")?.averageKg, 421.375);
  assert.equal(values.get("8")?.averageKg, 406);
  assert.equal(lines[0].poids, 472);
  assert.equal(shownSaleAmount(individual, values.get("autre-lot")), 1600);
});

test("bordereau partiel : pas de montant inventé et repli pour une ligne non facturée", () => {
  const values = project([{ ...bordereau[0], prix: null }]);
  assert.equal(values.get("0")?.averageKg, 421.375);
  assert.equal(shownSaleAmount(individual, values.get("0")), 1600);
  assert.equal(shownSaleAmount({ prixDefinitifHT: null, prixPrevuHT: null }, values.get("8")), null);
  const whole = project([{ key: "lot-VIF", poids: 4995, prix: 0 }]);
  assert.equal(shownSaleAmount(individual, whole.get("8")), 0);
});

test("aucune facturation obsolète, ambiguë ou invalide n'entre dans le CA", () => {
  assert.equal(project(bordereau, ids.slice(1)).size, 0);
  assert.equal(project(bordereau, [...ids.slice(1), ids[1]]).size, 0);
  assert.equal(project([bordereau[0], bordereau[0]]).size, 0);
  assert.equal(project([...bordereau, { key: "lot-VIF", poids: 4995, prix: 5 }]).size, 0);
  assert.equal(project([{ key: "M-VIF", poids: 3371, prix: NaN }]).size, 0);
});
