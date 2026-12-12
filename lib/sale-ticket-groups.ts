import type { BilledTicket } from "@/lib/sale-ticket-summary";
import { prisma } from "@/lib/prisma";
import { ticketGroupsFromLogs } from "@/lib/sale-tickets";

export async function readSaleTicketGroups(db: Pick<typeof prisma, "actionLog"> = prisma) {
  const logs = await db.actionLog.findMany({
    where: { reverted: false, OR: [{ type: "CREATE_SORTIE", description: { startsWith: "Vente groupée :" } }, { type: "SALE_TICKET_MEMBERSHIP" }] },
    select: { id: true, type: true, revertData: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return ticketGroupsFromLogs(logs);
}

export async function readSaleTicketBilled(db: Pick<typeof prisma, "actionLog"> = prisma) {
  const logs = await db.actionLog.findMany({where:{type:"SALE_TICKET_BILLED",reverted:false},
    select:{revertData:true},orderBy:[{createdAt:"desc"},{id:"desc"}]});
  const result = new Map<string, BilledTicket>();
  for (const log of logs) {
    try {
      const { group, ids, rows } = JSON.parse(log.revertData);
      if (typeof group === "string" && Array.isArray(ids) && Array.isArray(rows) && !result.has(group)) result.set(group,{ids,rows});
    } catch { /* skip malformed logs */ }
  }
  return result;
}
