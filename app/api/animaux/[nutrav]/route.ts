import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction } from "@/lib/action-log";
import { dateEngraissementValide, jourEngraissement, marqueurClassementEngraissement } from "@/lib/animal-finishing.mjs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ nutrav: string }> }
) {
  const { nutrav } = await params;

  const animal = await prisma.animal.findUnique({
    where: { nutrav },
    include: {
      mere: { select: { id: true, nutrav: true, nobovi: true } },
      taureau: true,
      veaux: {
        select: { id: true, nutrav: true, nobovi: true, danais: true, sexbov: true, statut: true },
        orderBy: { danais: "desc" },
      },
      vaccinations: { orderBy: { date: "desc" } },
      evenements: { orderBy: { date: "desc" } },
      pesees: { orderBy: { date: "desc" } },
      velagesVache: {
        orderBy: { date: "desc" },
        include: {
          veau: { select: { nutrav: true, nobovi: true, sexbov: true } },
        },
      },
      velageVeau: {
        include: {
          vache: { select: { nutrav: true, nobovi: true } },
        },
      },
      saillies: {
        orderBy: { date: "desc" },
        include: { gestation: true, taureau: true },
      },
    },
  });

  if (!animal) {
    return NextResponse.json({ error: "Animal non trouvé" }, { status: 404 });
  }

  return NextResponse.json(animal);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ nutrav: string }> }
) {
  const { nutrav } = await params;
  const body = await request.json();

  if ("sevreFait" in body) {
    return NextResponse.json(
      {
        error:
          "Le sevrage doit utiliser le parcours dédié afin de vérifier le cycle mère–veau actuel.",
      },
      { status: 409 }
    );
  }

  const animal = await prisma.animal.findUnique({
    where: { nutrav },
    include: { sortie: { select: { date: true } } },
  });
  if (!animal) return NextResponse.json({ error: "Animal non trouvé" }, { status: 404 });

  if ("dateDebutEngraissement" in body) {
    if (animal.categorie !== "ENGRAISSEMENT") {
      return NextResponse.json({ error: "Cette fiche n’est plus dans la catégorie Engraissement." }, { status: 409 });
    }
    const jour = body.dateDebutEngraissement;
    const derniereDate = animal.statut !== "ACTIF" && animal.sortie ? animal.sortie.date : new Date();
    if (!dateEngraissementValide(jour) || jour < jourEngraissement(animal.danais) || jour > jourEngraissement(derniereDate)) {
      return NextResponse.json({ error: "Choisis une date comprise entre la naissance et la sortie, ou aujourd’hui si l’animal est présent." }, { status: 400 });
    }
    const enregistre = await prisma.$transaction(async (tx) => {
      const verrou = await tx.animal.updateMany({
        where: { id: animal.id, updatedAt: animal.updatedAt, categorie: "ENGRAISSEMENT" },
        data: { updatedAt: new Date(Math.max(Date.now(), animal.updatedAt.getTime() + 1)) },
      });
      if (verrou.count !== 1) return false;

      await tx.actionLog.create({
        data: {
          type: "PATCH_ANIMAL",
          description: `Début d’engraissement renseigné pour ${nutrav}`,
          revertData: JSON.stringify([{
            op: "update", model: "animal", where: { id: animal.id }, data: {},
            conduite: { type: "engraissement", jour, correction: true },
          }]),
        },
      });
      return true;
    });
    return enregistre
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "La fiche a été modifiée. Actualise-la puis réessaie." }, { status: 409 });
  }

  if ("motifEngraissement" in body && (typeof body.motifEngraissement !== "string"
    || body.motifEngraissement.length > 500
    || !["A_ENGRAISSER", "ENGRAISSEMENT"].includes(body.categorie)
    || body.categorie === animal.categorie)) {
    return NextResponse.json({ error: "Le motif doit accompagner un nouveau classement à engraisser ou en engraissement (500 caractères maximum)." }, { status: 400 });
  }

  // Capture previous values for undo
  const prevFields: Record<string, unknown> = {};
  if ("sexbov"        in body) prevFields.sexbov        = animal.sexbov;
  if ("nobovi"        in body) prevFields.nobovi        = animal.nobovi;
  if ("statut"        in body) prevFields.statut        = animal.statut;
  if ("estGenisse"    in body) prevFields.estGenisse    = animal.estGenisse;
  if ("notes"         in body) prevFields.notes         = animal.notes;
  if ("danais"        in body) prevFields.danais        = animal.danais;
  if ("boucleFaite"   in body) { prevFields.boucleFaite = animal.boucleFaite; prevFields.dateBouclage = animal.dateBouclage; }
  if ("tarieFaite"    in body) { prevFields.tarieFaite = animal.tarieFaite; prevFields.dateTarie = animal.dateTarie; }
  if ("categorie"     in body) prevFields.categorie     = animal.categorie;
  if ("groupeId"      in body) prevFields.groupeId      = animal.groupeId;
  if ("aEchographier" in body) prevFields.aEchographier = animal.aEchographier;
  if ("numeroNational" in body) prevFields.numeroNational = animal.numeroNational;

  if ("sexbov" in body && body.sexbov !== "M" && body.sexbov !== "F") {
    return NextResponse.json({ error: "Sexe invalide : M ou F attendu" }, { status: 400 });
  }

  const data: Record<string, unknown> = { updatedAt: new Date() };
  if ("sexbov"       in body) data.sexbov       = body.sexbov;
  if ("nobovi"       in body) data.nobovi       = body.nobovi?.trim() || null;
  if ("statut"       in body) data.statut       = body.statut;
  if ("estGenisse"   in body) data.estGenisse   = body.estGenisse;
  if ("notes"        in body) data.notes        = body.notes?.trim() || null;
  if ("danais"       in body) data.danais       = new Date(body.danais);
  if ("boucleFaite"  in body) {
    data.boucleFaite = body.boucleFaite;
    data.dateBouclage = body.boucleFaite ? (animal.boucleFaite ? animal.dateBouclage : new Date()) : null;
  }
  if ("tarieFaite"   in body) {
    data.tarieFaite = body.tarieFaite;
    data.dateTarie = body.tarieFaite ? new Date() : null;
  }
  if ("categorie"    in body) data.categorie    = body.categorie ?? null;
  if ("groupeId"     in body) data.groupeId     = body.groupeId ?? null;
  if ("aEchographier" in body) data.aEchographier = Boolean(body.aEchographier);
  if ("numeroNational" in body) data.numeroNational = body.numeroNational?.trim().toUpperCase() || null;

  // A category transition and its dated history are recorded together.
  if ("categorie" in body && (body.categorie ?? null) !== animal.categorie) {
    const date = new Date();
    const conduite = marqueurClassementEngraissement(animal, body.categorie, body.statut, date, body.motifEngraissement);
    const desc = conduite ? `${conduite.type === "a_engraisser" ? "Classée à engraisser" : "Début d’engraissement"} · ${nutrav} · ${conduite.jour}` : `Catégorie de l’animal ${nutrav} modifiée`;
    const result = await prisma.$transaction(async tx => {
      const verrou = await tx.animal.updateMany({
        where: { id: animal.id, updatedAt: animal.updatedAt, categorie: animal.categorie },
        data: { ...data, updatedAt: new Date(Math.max(date.getTime(), animal.updatedAt.getTime() + 1)) },
      });
      if (verrou.count !== 1) return null;
      const updated = await tx.animal.findUniqueOrThrow({ where: { id: animal.id } });
      const log = await tx.actionLog.create({ data: {
        type: "PATCH_ANIMAL", description: desc,
        revertData: JSON.stringify([{ op: "update", model: "animal", where: { id: animal.id }, data: prevFields, conduite }]),
      } });
      return { animal: updated, _undoId: log.id, _undoDesc: desc };
    });
    return result ? NextResponse.json({ success: true, ...result })
      : NextResponse.json({ error: "La fiche a été modifiée. Actualise-la puis réessaie." }, { status: 409 });
  }

  const updated = await prisma.animal.update({ where: { nutrav }, data });

  const desc = `Animal ${nutrav}${animal.nobovi ? ` (${animal.nobovi})` : ''} modifié`;
  let undoId = "";
  try {
    const revertSteps: Array<{ op: string; model: string; where?: Record<string, unknown>; data?: Record<string, unknown> }> = [
      { op: "update", model: "animal", where: { nutrav }, data: prevFields },
    ];
    undoId = await logAction("PATCH_ANIMAL", desc, revertSteps as Parameters<typeof logAction>[2]);
  } catch {}

  return NextResponse.json({ success: true, animal: updated, _undoId: undoId, _undoDesc: desc });
}

