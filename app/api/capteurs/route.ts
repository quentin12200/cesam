import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  // The existing session middleware protects /api/capteurs, like the attribution API.
  let numero: unknown;
  try {
    numero = (await request.json())?.numero;
  } catch {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  if (typeof numero !== "number" || !Number.isInteger(numero) || numero < 1 || numero > 2147483647) {
    return NextResponse.json({ error: "Saisis un numéro de capteur entier et positif." }, { status: 400 });
  }

  try {
    const capteur = await prisma.capteurVelage.create({ data: { numero } });
    return NextResponse.json(capteur, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: `Le capteur ${numero} existe déjà.` }, { status: 409 });
    }
    console.error("POST /api/capteurs error:", error);
    return NextResponse.json({ error: "Impossible d’ajouter le capteur." }, { status: 500 });
  }
}
