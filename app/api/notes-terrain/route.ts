import { ANIMAL_POST_IT_PREFIX } from "@/lib/animal-post-it";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { webpush } from "@/lib/push";
import { logAction } from "@/lib/action-log";
import { parseNotificationPreferences } from "@/lib/notification-preferences";

export async function GET(request: NextRequest) {
  // ?historique=1 renvoie tout l'historique (notes traitées incluses).
  const historique = request.nextUrl.searchParams.get("historique") === "1";
  const notes = await prisma.noteTerrain.findMany({
    where: {
      NOT: { id: { startsWith: ANIMAL_POST_IT_PREFIX } },
      ...(historique ? {} : { traitee: false }),
    },
    orderBy: { createdAt: "desc" },
    take: historique ? 300 : undefined,
  });
  return NextResponse.json(notes);
}

export async function POST(request: NextRequest) {
  const { texte } = await request.json();
  if (!texte?.trim()) {
    return NextResponse.json({ error: "texte requis" }, { status: 400 });
  }

  const note = await prisma.noteTerrain.create({
    data: { texte: texte.trim() },
  });

  // Push notification instantanée à tous les abonnés
  try {
    const subscriptions = (await prisma.pushSubscription.findMany()).filter(
      (subscription) => parseNotificationPreferences(subscription.preferencesJson).fieldNotes
    );
    if (subscriptions.length > 0) {
      const body = texte.length > 100 ? texte.slice(0, 97) + "…" : texte;
      const payload = JSON.stringify({
        title: "🎙️ Note terrain dictée",
        body,
        url: "/",
      });
      const toDelete: string[] = [];
      await Promise.all(
        subscriptions.map(async (sub) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload
            );
          } catch (err: unknown) {
            const status = (err as { statusCode?: number }).statusCode;
            if (status === 410 || status === 404) toDelete.push(sub.id);
          }
        })
      );
      if (toDelete.length > 0) {
        await prisma.pushSubscription.deleteMany({ where: { id: { in: toDelete } } });
      }
    }
  } catch {
    // Push failure doesn't fail the note creation
  }

  const desc = "Note terrain enregistrée";
  let undoId = "";
  try {
    undoId = await logAction("CREATE_NOTE", desc, { op: "delete", model: "noteTerrain", id: note.id });
  } catch {}

  return NextResponse.json({ ...note, _undoId: undoId, _undoDesc: desc }, { status: 201 });
}
