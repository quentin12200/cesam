import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ANIMAL_POST_IT_MAX_LENGTH, animalPostItId } from "@/lib/animal-post-it";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ nutrav: string }> }
) {
  const { nutrav } = await params;
  const body = await request.json().catch(() => undefined);
  const postIt = body?.postIt;
  if (postIt !== null && (
    typeof postIt?.texte !== "string" || !postIt.texte.trim()
    || postIt.texte.trim().length > ANIMAL_POST_IT_MAX_LENGTH || typeof postIt.rappelVelage !== "boolean"
  )) {
    return NextResponse.json({ error: "Post-it invalide." }, { status: 400 });
  }

  const animal = await prisma.animal.findUnique({ where: { nutrav }, select: { id: true } });
  if (!animal) return NextResponse.json({ error: "Animal introuvable." }, { status: 404 });

  const id = animalPostItId(animal.id);
  if (postIt === null) {
    await prisma.noteTerrain.deleteMany({ where: { id } });
    return NextResponse.json({ postIt: null });
  }

  const note = { texte: postIt.texte.trim(), rappelVelage: postIt.rappelVelage };
  const texte = JSON.stringify(note);
  await prisma.noteTerrain.upsert({
    where: { id },
    create: { id, texte, traitee: true },
    update: { texte, traitee: true },
  });
  return NextResponse.json({ postIt: note });
}
