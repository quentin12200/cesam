import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { deploymentEnvironment } from "@/lib/database-guard";
import { readSnapshot } from "@/app/stabulation/shared-plan";

export const dynamic = "force-dynamic";
const scope = { profil: "commun", module: "stabulation-partage-v1" };
const key = { profil_module: scope };
const allowed = () => ["beta", "local"].includes(deploymentEnvironment(process.env));
const reply = (v: unknown, status = 200) => NextResponse.json(v, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  if (!allowed()) return reply({ error: "Disponible uniquement en bêta." }, 404);
  const row = await prisma.miseEnPage.findUnique({ where: key });
  if (!row) return reply({ revision: null, data: null });
  const data = readSnapshot(JSON.parse(row.sections));
  return data && row.raccourcis ? reply({ revision: row.raccourcis, data }) : reply({ error: "Plan partagé illisible." }, 500);
}

export async function PUT(request: Request) {
  if (!allowed()) return reply({ error: "Disponible uniquement en bêta." }, 404);
  if (!request.headers.get("content-type")?.startsWith("application/json") || request.headers.get("sec-fetch-site") === "cross-site") {
    return reply({ error: "Requête non valide." }, 400);
  }
  const raw = await request.text();
  if (raw.length > 1_000_000) return reply({ error: "Plan trop volumineux." }, 413);
  let body: { expected?: unknown; data?: unknown } | null;
  try { body = JSON.parse(raw); } catch { return reply({ error: "Plan illisible." }, 400); }
  const data = readSnapshot(body?.data);
  const expected = body?.expected;
  if (!data || (expected !== null && (typeof expected !== "string" || !/^[0-9a-f-]{36}$/.test(expected)))) {
    return reply({ error: "Plan non valide." }, 400);
  }
  const revision = crypto.randomUUID();
  const values = { sections: JSON.stringify(data), raccourcis: revision };
  if (expected === null) {
    try { await prisma.miseEnPage.create({ data: { ...scope, ...values } }); }
    catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) throw error;
      return reply({ error: "Le plan a changé sur un autre appareil." }, 409);
    }
  } else {
    const updated = await prisma.miseEnPage.updateMany({ where: { ...scope, raccourcis: expected }, data: values });
    if (updated.count !== 1) return reply({ error: "Le plan a changé sur un autre appareil." }, 409);
  }
  return reply({ revision });
}
