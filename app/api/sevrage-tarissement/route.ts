import { endOfDay } from "date-fns";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getCategorie } from "@/lib/utils";
import { isStabulationCalf } from "@/lib/stabulation-calf";
import { calfCycleSelect, findCalfWithCurrentCycle } from "@/lib/weaning-dry-off-data";
import type { RevertStep } from "@/lib/action-log";
import { getCurrentCalvingCycle, resolveCalfMother, type CurrentCalvingCycle, type WeaningDryOffAction } from "@/lib/weaning-dry-off";

const ACTIONS: WeaningDryOffAction[] = [
  "COMBINED",
  "WEAN_ONLY",
  "DRY_OFF_ONLY",
  "UNDO_WEANING",
];

function parseActionDate(value: unknown) {
  if (typeof value !== "string") return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00.000Z`)
    : new Date(value);
  if (Number.isNaN(date.getTime()) || date > endOfDay(new Date())) return null;
  return date;
}

type StoredUpdateStep = {
  op: "update";
  model: string;
  where?: { id?: string; nutrav?: string };
  data?: Record<string, unknown>;
};

function readUpdateSteps(value: string): StoredUpdateStep[] {
  try {
    const raw = JSON.parse(value);
    return (Array.isArray(raw) ? raw : [raw]).filter(
      (step): step is StoredUpdateStep =>
        step?.op === "update" && step?.model === "animal"
    );
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const calfId = typeof body?.calfId === "string" ? body.calfId : "";
  const action = body?.action as WeaningDryOffAction | undefined;
  const actionDate = parseActionDate(body?.date);

  if (
    !calfId ||
    !action ||
    !ACTIONS.includes(action) ||
    (action !== "UNDO_WEANING" && !actionDate)
  ) {
    return NextResponse.json(
      { error: "Action ou date invalide." },
      { status: 400 }
    );
  }

  const context = await findCalfWithCurrentCycle(calfId);
  const allowsStandaloneCalf = action === "WEAN_ONLY" || action === "UNDO_WEANING";
  if (!context && !allowsStandaloneCalf) {
    return NextResponse.json(
      { error: "Le cycle mère–veau actuel n’a pas pu être établi." },
      { status: 409 }
    );
  }

  const standaloneCalf = !context && allowsStandaloneCalf
    ? await prisma.animal.findFirst({
        where: { id: calfId, statut: "ACTIF" },
        select: {
          id: true,
          nutrav: true,
          sevreFait: true,
          dateSevrage: true,
        },
      })
    : null;
  const calf = context?.calf ?? standaloneCalf;
  if (!calf) {
    return NextResponse.json(
      { error: "Le veau actif n’a pas été retrouvé." },
      { status: 404 }
    );
  }
  const currentCycle = context?.currentCycle ?? null;
  const mother = currentCycle?.mother ?? null;

  if (action === "UNDO_WEANING") {
    const reversibleSince = new Date(Date.now() - 12 * 60 * 60 * 1000);
    if (
      !calf.sevreFait ||
      !calf.dateSevrage ||
      calf.dateSevrage < reversibleSince
    ) {
      return NextResponse.json(
        { error: "Ce sevrage n’est plus annulable depuis cette liste." },
        { status: 409 }
      );
    }

    const logs = await prisma.actionLog.findMany({
      where: {
        type: {
          in: [
            "SEVRAGE",
            "SEVRAGE_TARISSEMENT_AUTO",
            "SEVRAGE_TARISSEMENT",
            "TARISSEMENT_MANUEL",
            "TARISSEMENT",
            "PATCH_ANIMAL",
          ],
        },
        reverted: false,
        createdAt: { gte: reversibleSince },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        type: true,
        revertData: true,
        createdAt: true,
      },
    });
    const weaningLog = logs.find((log) =>
      readUpdateSteps(log.revertData).some(
        (step) =>
          (step.where?.id === calf.id ||
            step.where?.nutrav === calf.nutrav) &&
          step.data?.sevreFait === false
      )
    );
    if (!weaningLog) {
      return NextResponse.json(
        { error: "L’action de sevrage à annuler n’a pas été retrouvée." },
        { status: 409 }
      );
    }

    const latestDryOffLog = mother
      ? logs.find((log) =>
          readUpdateSteps(log.revertData).some(
            (step) =>
              (step.where?.id === mother.id ||
                step.where?.nutrav === mother.nutrav) &&
              step.data?.tarieFaite === false
          )
        )
      : null;
    const latestDryOffWasAutomatic = Boolean(
      latestDryOffLog &&
        ([
          "SEVRAGE_TARISSEMENT_AUTO",
          "SEVRAGE_TARISSEMENT",
        ].includes(latestDryOffLog.type) ||
          (latestDryOffLog.type === "PATCH_ANIMAL" &&
            readUpdateSteps(latestDryOffLog.revertData).some(
              (step) => step.data?.sevreFait === false
            )))
    );
    const automaticMotherStep =
      mother && latestDryOffLog && latestDryOffWasAutomatic
        ? readUpdateSteps(latestDryOffLog.revertData).find(
            (step) =>
              (step.where?.id === mother.id ||
                step.where?.nutrav === mother.nutrav) &&
              step.data?.tarieFaite === false
          )
        : null;

    try {
      await prisma.$transaction(async (tx) => {
        await tx.animal.update({
          where: { id: calf.id },
          data: { sevreFait: false, dateSevrage: null },
        });
        if (automaticMotherStep?.data && mother?.tarieFaite) {
          await tx.animal.update({
            where: { id: mother.id },
            data: {
              tarieFaite: Boolean(automaticMotherStep.data.tarieFaite),
              dateTarie:
                typeof automaticMotherStep.data.dateTarie === "string"
                  ? new Date(automaticMotherStep.data.dateTarie)
                  : null,
            },
          });
        }
        await tx.actionLog.update({
          where: { id: weaningLog.id },
          data: { reverted: true, revertedAt: new Date() },
        });
      });
    } catch (error) {
      console.error("UNDO /api/sevrage-tarissement error:", error);
      return NextResponse.json(
        { error: "L’annulation du sevrage a échoué." },
        { status: 500 }
      );
    }

    const motherStillDriedOff = mother
      ? automaticMotherStep
        ? false
        : mother.tarieFaite
      : false;
    return NextResponse.json({
      ok: true,
      undone: true,
      cycleProgress: currentCycle
        ? {
            total: currentCycle.linkedCalves.length,
            weaned: Math.max(
              0,
              currentCycle.linkedCalves.filter(
                (linkedCalf) => linkedCalf.sevreFait
              ).length - 1
            ),
            pending: currentCycle.pendingCalves.length + 1,
          }
        : null,
      calf: { id: calf.id, sevreFait: false, dateSevrage: null },
      mother: mother
        ? {
            id: mother.id,
            tarieFaite: motherStillDriedOff,
            dateTarie: motherStillDriedOff
              ? mother.dateTarie?.toISOString() ?? null
              : null,
          }
        : null,
    });
  }

  const mustWean = action !== "DRY_OFF_ONLY";
  const manualDryOff = action === "DRY_OFF_ONLY";

  if (mustWean && calf.sevreFait) {
    return NextResponse.json(
      { error: "Ce veau est déjà enregistré comme sevré." },
      { status: 409 }
    );
  }

  let automaticDryOff = false;
  const effectiveActionDate = actionDate as Date;
  let undoId = "";

  try {
    await prisma.$transaction(async (tx) => {
      ({ automaticDryOff, undoId } = await recordWeaning(tx, calf, currentCycle, effectiveActionDate, mustWean, manualDryOff));
    });
  } catch (error) {
    console.error("POST /api/sevrage-tarissement error:", error);
    return NextResponse.json(
      { error: "L’enregistrement du sevrage ou du tarissement a échoué." },
      { status: 500 }
    );
  }

  const cycleWeanedCount = currentCycle
    ? currentCycle.linkedCalves.filter((linkedCalf) => linkedCalf.sevreFait)
        .length + (mustWean ? 1 : 0)
    : 0;
  const cyclePendingCount = currentCycle
    ? Math.max(
        0,
        currentCycle.pendingCalves.length - (mustWean ? 1 : 0)
      )
    : 0;
  const mustDryOff = manualDryOff || automaticDryOff;

  return NextResponse.json({
    ok: true,
    automaticDryOff,
    cycleProgress: currentCycle
      ? {
          total: currentCycle.linkedCalves.length,
          weaned: cycleWeanedCount,
          pending: cyclePendingCount,
        }
      : null,
    calf: {
      id: calf.id,
      sevreFait: mustWean ? true : calf.sevreFait,
      dateSevrage: mustWean
        ? effectiveActionDate.toISOString()
        : calf.dateSevrage?.toISOString() ?? null,
    },
    mother: mother
      ? {
          id: mother.id,
          tarieFaite: mustDryOff ? true : mother.tarieFaite,
          dateTarie: mustDryOff
            ? effectiveActionDate.toISOString()
            : mother.dateTarie?.toISOString() ?? null,
        }
      : null,
    _undoId: undoId,
  });
}

async function recordWeaning(
  tx: Prisma.TransactionClient,
  calf: { id: string; nutrav: string; sevreFait: boolean; dateSevrage: Date | null },
  currentCycle: CurrentCalvingCycle | null,
  effectiveActionDate: Date,
  mustWean: boolean,
  manualDryOff: boolean,
) {
  const mother = currentCycle?.mother ?? null;
  let automaticDryOff = false;
  const revertSteps: RevertStep[] = [];
  let undoId = "";
  if (mustWean) {
    revertSteps.push({
      op: "update",
      model: "animal",
      where: { id: calf.id },
      data: {
        sevreFait: calf.sevreFait,
        dateSevrage: calf.dateSevrage?.toISOString() ?? null,
      },
    });
    const updated = await tx.animal.updateMany({
      where: { id: calf.id, statut: "ACTIF", sevreFait: false },
      data: { sevreFait: true, dateSevrage: effectiveActionDate },
    });
    if (!updated.count) throw new Error("Sevrage déjà enregistré ou veau sorti.");
    if (currentCycle && mother) {
      const remainingCalves = await tx.animal.count({
        where: {
          id: { in: currentCycle.linkedCalves.map((linkedCalf) => linkedCalf.id) },
          statut: "ACTIF",
          sevreFait: false,
        },
      });
      automaticDryOff = !mother.tarieFaite && remainingCalves === 0;
    }
  }

  const mustDryOff = manualDryOff || automaticDryOff;
  if (mustDryOff && mother && !mother.tarieFaite) {
    revertSteps.push({
      op: "update",
      model: "animal",
      where: { id: mother.id },
      data: {
        tarieFaite: mother.tarieFaite,
        dateTarie: mother.dateTarie?.toISOString() ?? null,
      },
    });
    await tx.animal.update({
      where: { id: mother.id },
      data: { tarieFaite: true, dateTarie: effectiveActionDate },
    });
  }

  if (revertSteps.length > 0) {
    const description = mustWean
      ? automaticDryOff && mother
        ? `Sevrage de ${calf.nutrav} et tarissement automatique de ${mother.nutrav}`
        : `Sevrage de ${calf.nutrav}`
      : `Tarissement manuel de ${mother?.nutrav ?? "la mère"}`;
    const log = await tx.actionLog.create({
      data: {
        type: mustWean
          ? automaticDryOff
            ? "SEVRAGE_TARISSEMENT_AUTO"
            : "SEVRAGE"
          : "TARISSEMENT_MANUEL",
        description,
        revertData: JSON.stringify(revertSteps),
      },
    });
    undoId = log.id;
  }
  return { automaticDryOff, undoId };
}

class StabulationWeaningConflict extends Error {}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const ids: unknown = body?.calfIds;
  if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== "string" || !id)) {
    return NextResponse.json({ error: "Sélection de veaux invalide." }, { status: 400 });
  }

  const calfIds = [...new Set<string>(ids)];
  const effectiveActionDate = new Date();
  try {
    await prisma.$transaction(async tx => {
      const calves = await tx.animal.findMany({
        where: { id: { in: calfIds }, statut: "ACTIF" },
        select: { ...calfCycleSelect, sexbov: true, estGenisse: true, categorie: true,
          mere: { select: { id: true, statut: true, tarieFaite: true } },
        },
        orderBy: { id: "asc" },
      });
      if (calves.length !== calfIds.length || calves.some(calf => {
        const category = getCategorie(calf.sexbov, calf.danais, calf.estGenisse, calf.categorie);
        const mother = resolveCalfMother<{ id: string; statut: string; tarieFaite: boolean }>(calf);
        const withMother = !!mother && mother.id !== calf.id && mother.statut === "ACTIF" && !mother.tarieFaite;
        return !isStabulationCalf(category, withMother || calf.sevreFait);
      })) {
        throw new StabulationWeaningConflict("Un veau du plan est sorti ou a changé de catégorie. Actualise le plan.");
      }
      for (const calf of calves) {
        // Un veau sevré entre-temps conserve sa date et son historique.
        if (!calf.sevreFait) await recordWeaning(tx, calf, getCurrentCalvingCycle(calf), effectiveActionDate, true, false);
      }
    }, { maxWait: 10_000, timeout: 30_000 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof StabulationWeaningConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("PATCH /api/sevrage-tarissement error:", error);
    return NextResponse.json({ error: "L’enregistrement des sevrages a échoué. Vérifie le plan puis réessaie." }, { status: 500 });
  }
}
