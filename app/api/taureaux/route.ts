import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction } from "@/lib/action-log";
import { normalizeGenealogyNational } from "@/lib/animal-genealogy-data";
import { BOVINE_BREED_CODES } from "@/lib/bovine-breed-codes";
import { nationalWithCountry, canonicalName, fullNational } from "@/lib/bull-identity";

export async function GET() {
  const taureaux = await prisma.taureau.findMany({
    select: { id: true, nupere: true, nopere: true, present: true, traper: true },
    orderBy: { nopere: "asc" },
  });

  const records = await prisma.actionLog.findMany({
    where: { type: "CREATE_TAUREAU", reverted: false, revertData: { contains: '"breedCode"' } },
    select: { revertData: true },
  });
  const breeds = new Map<string, string>();
  for (const { revertData } of records) {
    try {
      const row = JSON.parse(revertData);
      if (row.op === "delete" && row.model === "taureau" && typeof row.id === "string" &&
          typeof row.breedCode === "string" && Object.hasOwn(BOVINE_BREED_CODES, row.breedCode)) {
        breeds.set(row.id, row.breedCode);
      }
    } catch { /* Ancien format du journal : rien à lire. */ }
  }
  return NextResponse.json({ taureaux: taureaux.map(bull => ({ ...bull, breedCode: breeds.get(bull.id) ?? null })) });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { nupere, nopere, traper, present, numeroACompleter, breedCode, ficheIA } = body;
    if (breedCode != null && (typeof breedCode !== "string" || !Object.hasOwn(BOVINE_BREED_CODES, breedCode))) {
      return NextResponse.json({ error: "Choisis un code de race dans la liste." }, { status: 400 });
    }
    if (ficheIA === true && (
      typeof nopere !== "string" || !nopere.trim() || nopere.trim().length > 120 ||
      (nupere != null && (typeof nupere !== "string" || !/^(?:[A-Z]{2})?\d{8,15}$/.test(nationalWithCountry(nupere)))) ||
      (traper != null && (typeof traper !== "string" || traper.trim().length > 40)) ||
      (!nupere?.trim() && !traper?.trim())
    )) {
      return NextResponse.json({ error: "Saisis le nom et au moins un numéro du taureau. Le numéro national contient 8 à 15 chiffres, avec un code pays facultatif." }, { status: 400 });
    }
    const pending = numeroACompleter === true && !nupere?.trim();
    if (pending && (!nopere?.trim() || nopere.trim().length > 120)) return NextResponse.json({ error: "Nom requis pour créer une fiche à compléter" }, { status: 400 });
    const identity = pending ? `A_COMPLETER_${crypto.randomUUID()}` : nupere?.trim();

    if (!identity) {
      return NextResponse.json({ error: "Le numéro du taureau est requis" }, { status: 400 });
    }

    const normalized = normalizeGenealogyNational(identity);
    const candidates = await prisma.taureau.findMany({
      where: {
        OR: [
          { nupere: { contains: normalized } },
          { nupere: { contains: normalized.slice(-Math.min(8, normalized.length)) } },
        ],
      },
      select: { id: true, nupere: true, nopere: true },
    });
    const existing = candidates.find(
      (candidate) => normalizeGenealogyNational(candidate.nupere) === normalized,
    );
    if (existing) {
      return NextResponse.json({
        error: `Ce reproducteur existe déjà sous le numéro ${existing.nupere}${existing.nopere ? ` (${existing.nopere})` : ""}. Sélectionne sa fiche existante.`,
      }, { status: 409 });
    }

    // Une simple référence nominale (ex. ARGUS) ne doit jamais créer une
    // deuxième fiche si le même nom existe sous un numéro national complet.
    // L'utilisateur doit sélectionner la fiche existante, sans rapprochement
    // automatique sur un nom qui peut être partagé par plusieurs taureaux.
    if (ficheIA === true || pending || !fullNational(identity)) {
      const enteredName = canonicalName(nopere?.trim() || identity);
      if (enteredName) {
        const all = await prisma.taureau.findMany({
          select: { id: true, nupere: true, nopere: true },
        });
        const sameNames = all.filter((bull) =>
          canonicalName(bull.nopere) === enteredName ||
          canonicalName(bull.nupere) === enteredName
        );
        if (sameNames.length > 0) {
          return NextResponse.json({
            error: `Un reproducteur portant ce nom existe déjà (${sameNames.map((b) => b.nupere).join(", ")}). Sélectionne sa fiche avant d'enregistrer l'IA ; aucune nouvelle fiche n'a été créée.`,
          }, { status: 409 });
        }
      }
    }

    const data = {
      nupere: pending ? identity : nationalWithCountry(identity),
      nopere: nopere?.trim() || null,
      traper: traper?.trim() || null,
      present: present !== false,
      updatedAt: new Date(),
    };
    // Le code de race est une métadonnée de la fiche dans son journal de
    // création. L'enregistrer dans la même transaction évite une fiche partielle
    // et rend le correctif compatible avec les bases sans migration.
    if (!breedCode) {
      const taureau = await prisma.taureau.create({ data });
      const desc = `Taureau ${taureau.nopere ?? taureau.nupere} ajouté`;
      let undoId = "";
      try {
        undoId = await logAction("CREATE_TAUREAU", desc, { op: "delete", model: "taureau", id: taureau.id });
      } catch { /* L'enregistrement de base reste disponible sans journal. */ }
      return NextResponse.json({ ...taureau, _undoId: undoId, _undoDesc: desc }, { status: 201 });
    }
    const { taureau, undoId, desc } = await prisma.$transaction(async tx => {
      const taureau = await tx.taureau.create({ data });
      const desc = `Taureau ${taureau.nopere ?? taureau.nupere} ajouté`;
      const log = await tx.actionLog.create({ data: {
        type: "CREATE_TAUREAU",
        description: desc,
        revertData: JSON.stringify({ op: "delete", model: "taureau", id: taureau.id, ...(breedCode ? { breedCode } : {}) }),
      } });
      return { taureau, undoId: log.id, desc };
    });

    return NextResponse.json({ ...taureau, _undoId: undoId, _undoDesc: desc }, { status: 201 });
  } catch (err) {
    console.error("POST /api/taureaux error:", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}


// Les identifiants sont corrigés sur la même fiche : les relations par ID restent intactes.
// Les anciennes références textuelles exactes sont conservées via une mise à jour atomique.
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id : "";
    const name = typeof body?.nopere === "string" ? body.nopere.trim() : null;
    const number = typeof body?.nupere === "string" ? nationalWithCountry(body.nupere.trim()) : null;
    const work = typeof body?.traper === "string" ? body.traper.trim() : null;
    if (!id || name === null || name.length > 120 || (work !== null && work.length > 40) || !number || !/^(?:[A-Z]{2})?\d{8,15}$/.test(number)) {
      return NextResponse.json({ error: "Nom ou numéro national invalide (8 à 15 chiffres, code pays facultatif)." }, { status: 400 });
    }
    const bull = await prisma.taureau.findUnique({ where: { id } });
    if (!bull) return NextResponse.json({ error: "Taureau introuvable." }, { status: 404 });
    const others = await prisma.taureau.findMany({ where: { id: { not: id } }, select: { id: true, nupere: true } });
    if (others.some((other) => normalizeGenealogyNational(other.nupere) === normalizeGenealogyNational(number))) {
      return NextResponse.json({ error: "Ce numéro national appartient déjà à un autre père. Vérifie les doublons avant correction." }, { status: 409 });
    }
    const oldNumber = bull.nupere;
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.taureau.update({ where: { id }, data: { nopere: name || null, nupere: number, ...(work !== null ? { traper: work || null } : {}) } });
      if (oldNumber !== number && fullNational(oldNumber)) {
        await tx.animal.updateMany({ where: { pereNationalManuel: oldNumber }, data: { pereNationalManuel: number } });
        await tx.velage.updateMany({ where: { pereNunati: oldNumber }, data: { pereNunati: number } });
      }
      return result;
    });
    try {
      await logAction("PATCH_TAUREAU_IDENTITE", `Identité du taureau ${oldNumber} corrigée`, {
        op: "update", model: "taureau", where: { id }, data: { nopere: bull.nopere, nupere: oldNumber, traper: bull.traper },
      });
    } catch {}
    return NextResponse.json({ ok: true, taureau: updated });
  } catch (error) {
    console.error("PATCH /api/taureaux error:", error);
    return NextResponse.json({ error: "Correction impossible. Vérifie le numéro et les références." }, { status: 500 });
  }
}

async function referencesForBull(bull: { id: string; nupere: string }) {
  const normalized = normalizeGenealogyNational(bull.nupere);
  const suffix = normalized.slice(-Math.min(normalized.length, 8));
  const [animals, breedings, manual, calvings] = await Promise.all([
    prisma.animal.count({ where: { taureauId: bull.id } }),
    prisma.saillie.count({ where: { taureauId: bull.id } }),
    prisma.animal.findMany({ where: { pereNationalManuel: { contains: suffix } }, select: { pereNationalManuel: true } }),
    prisma.velage.findMany({ where: { pereNunati: { contains: suffix } }, select: { pereNunati: true } }),
  ]);
  return {
    animals, breedings,
    manual: manual.filter((item) => normalizeGenealogyNational(item.pereNationalManuel) === normalized).length,
    calvings: calvings.filter((item) => normalizeGenealogyNational(item.pereNunati) === normalized).length,
  };
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    const bull = await prisma.taureau.findUnique({ where: { id } });
    if (!bull) return NextResponse.json({ error: "Taureau non trouvé" }, { status: 404 });
    const refs = await referencesForBull(bull);
    const total = refs.animals + refs.breedings + refs.manual + refs.calvings;
    if (total > 0) {
      return NextResponse.json({
        error: `Suppression refusée : ${refs.animals} lien(s) animal, ${refs.breedings} saillie(s), ${refs.manual} référence(s) manuelle(s) et ${refs.calvings} vêlage(s). Corrige ou fusionne d'abord les références.`,
        references: refs,
      }, { status: 409 });
    }
    await prisma.taureau.delete({ where: { id } });
    try {
      await logAction("DELETE_TAUREAU", `Taureau ${bull.nopere ?? bull.nupere} supprimé`, {
        op: "create", model: "taureau",
        data: { id: bull.id, nupere: bull.nupere, nopere: bull.nopere, traper: bull.traper, present: bull.present, updatedAt: new Date() },
      });
    } catch {}
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Suppression impossible. Vérifie les liens existants." }, { status: 409 });
  }
}
