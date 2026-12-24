import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseSemicolonCsv } from "@/lib/csv";
import { lireVelagesSynel, preparerVelagesSynel } from "@/lib/velages-synel.mjs";

export const maxDuration = 60;

class ApercuObsolete extends Error {}

type LignesSynel = ReturnType<typeof lireVelagesSynel>;
type Ajout = {
  etat: "a_ajouter";
  date: string;
  dateRetenue: string;
  dateSource: "CESAM" | "Synel";
  mereId: string;
  nomMere: string;
  veaux: {
    national: string | null;
    animalId: string | null;
    nutrav: string | null;
    nom: string | null;
    sexe: string | null;
    statut: "INCONNU" | "MORT_NE";
  }[];
};
type Ligne = Ajout
  | { etat: "deja_present"; mere: string; date: string; motif: string }
  | { etat: "a_verifier"; mere: string; date: string; motif: string };

async function analyser(db: Prisma.TransactionClient, source: LignesSynel) {
  const [animaux, velages] = await Promise.all([
    db.animal.findMany({
      select: {
        id: true, numeroNational: true, nunati: true, nutrav: true, nobovi: true,
        sexbov: true, danais: true, mereId: true,
      },
    }),
    db.velage.findMany({
      select: {
        id: true, date: true, vacheId: true, veauId: true,
        veauxDetails: { select: { animalId: true, nunati: true } },
      },
    }),
  ]);

  const lignes = preparerVelagesSynel(source.groupes, animaux, velages) as Ligne[];
  const aAjouter = lignes.filter(ligne => ligne.etat === "a_ajouter");
  const aVerifier = lignes.filter(ligne => ligne.etat === "a_verifier");
  const empreinte = createHash("sha256").update(JSON.stringify(aAjouter)).digest("hex");
  return { aAjouter, aVerifier, dejaPresents: lignes.length - aAjouter.length - aVerifier.length, empreinte };
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 512_000) {
    return NextResponse.json({ error: "Le relevé est trop volumineux." }, { status: 413 });
  }

  let source: LignesSynel;
  let mode: "apercu" | "import";
  let empreinte: unknown;
  try {
    const body = await request.json();
    if (typeof body?.csv !== "string" || body.csv.length > 500_000 ||
        (body.mode !== "apercu" && body.mode !== "import")) {
      throw new Error("Relevé ou action invalide.");
    }
    const rows = parseSemicolonCsv(body.csv);
    if (rows.length < 2 || rows.length > 2501) throw new Error("Le relevé doit contenir entre 1 et 2 500 naissances.");
    source = lireVelagesSynel(rows);
    mode = body.mode;
    empreinte = body.empreinte;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Relevé illisible." }, { status: 400 });
  }

  try {
    if (mode === "apercu") {
      const plan = await analyser(prisma, source);
      return NextResponse.json({
        aAjouter: plan.aAjouter.length, aVerifier: plan.aVerifier.length, dejaPresents: plan.dejaPresents,
        horsPeriode: source.horsPeriode, doublons: source.doublons, erreurs: source.erreurs,
        empreinte: plan.empreinte,
        exemples: plan.aAjouter.slice(0, 6).map(ligne => ({
          mere: ligne.nomMere, date: ligne.dateRetenue, source: ligne.dateSource, veaux: ligne.veaux.length,
        })),
        ecarts: plan.aVerifier.map(ligne => ({ mere: ligne.mere, date: ligne.date, motif: ligne.motif })),
      });
    }

    const ajoutes = await prisma.$transaction(async tx => {
      const plan = await analyser(tx, source);
      if (plan.empreinte !== empreinte) throw new ApercuObsolete();
      if (plan.aAjouter.length === 0) return 0;

      const nouveaux = plan.aAjouter.map(ligne => ({
        id: "synel-" + ligne.mereId + "-" + ligne.dateRetenue,
        date: new Date(ligne.dateRetenue),
        vacheId: ligne.mereId,
        qualificatif: "INCONNU",
        jumeaux: ligne.veaux.length === 2,
        nombreVeaux: ligne.veaux.length,
        notes: "Historique Synel · date déclarée " + ligne.date + " · date retenue : " + ligne.dateSource,
      }));
      await tx.velage.createMany({ data: nouveaux });
      await tx.veauVelage.createMany({
        data: plan.aAjouter.flatMap((ligne, index) => ligne.veaux.map(veau => ({
          velageId: nouveaux[index].id,
          animalId: veau.animalId,
          nunati: veau.national,
          nutrav: veau.nutrav,
          nom: veau.nom,
          sexe: veau.sexe,
          statut: veau.statut,
        }))),
      });
      return nouveaux.length;
    }, { timeout: 45_000 });

    return NextResponse.json({ ajoutes });
  } catch (error) {
    if (error instanceof ApercuObsolete) {
      return NextResponse.json({ error: "Le rapprochement a changé. Relance l’aperçu." }, { status: 409 });
    }
    console.error("[CESAM] Reprise historique Synel", error);
    return NextResponse.json({ error: "L’opération a échoué. Relance l’aperçu avant de réessayer." }, { status: 500 });
  }
}
