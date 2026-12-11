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
