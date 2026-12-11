import { prisma } from "@/lib/prisma";
import { ticketGroupsFromLogs } from "@/lib/sale-tickets";

export async function readSaleTicketGroups(db: Pick<typeof prisma, "actionLog"> = prisma) {
  const logs = await db.actionLog.findMany({
    where: { type: "CREATE_SORTIE", reverted: false, description: { startsWith: "Vente groupée :" } },
    select: { id: true, revertData: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return ticketGroupsFromLogs(logs);
}
