import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseSemicolonCsv } from "@/lib/csv";
import { lireVelagesSynel, preparerVelagesSynel, proposerMeresArchivesSynel } from "@/lib/velages-synel.mjs";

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

async function analyser(db: Prisma.TransactionClient, source: LignesSynel, inclureArchives: boolean) {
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

  type Candidate = (typeof animaux)[number];
  const archives: { propositions: Candidate[]; motifs: Map<string, string> } = inclureArchives
    ? proposerMeresArchivesSynel(source.groupes, animaux)
    : { propositions: [], motifs: new Map() };
  const lignes = preparerVelagesSynel(source.groupes, [...animaux, ...archives.propositions], velages) as Ligne[];
  const aAjouter = lignes.filter(ligne => ligne.etat === "a_ajouter");
  const meresRetenues = new Set(aAjouter.map(ligne => ligne.mereId));
  const aCreer = archives.propositions.filter(mere => meresRetenues.has(mere.id));
  const virtuelles = new Set(archives.propositions.map(mere => mere.id));
  for (const ligne of aAjouter) {
    for (const veau of ligne.veaux) {
      if (veau.animalId && virtuelles.has(veau.animalId) && !meresRetenues.has(veau.animalId)) {
        veau.animalId = null;
        veau.nutrav = null;
      }
    }
  }
  const aVerifier = lignes.filter(ligne => ligne.etat === "a_verifier").map(ligne => ({
    ...ligne,
    motif: archives.motifs.get(ligne.mere) ?? ligne.motif,
  }));
  const empreinte = createHash("sha256").update(JSON.stringify({ aAjouter, aCreer })).digest("hex");
  return { aAjouter, aCreer, aVerifier, dejaPresents: lignes.length - aAjouter.length - aVerifier.length, empreinte };
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 512_000) {
    return NextResponse.json({ error: "Le relevé est trop volumineux." }, { status: 413 });
  }

  let source: LignesSynel;
  let mode: "apercu" | "import";
  let empreinte: unknown;
  let inclureArchives = false;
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
    inclureArchives = body.inclureArchives === true;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Relevé illisible." }, { status: 400 });
  }

  try {
    if (mode === "apercu") {
      const plan = await analyser(prisma, source, inclureArchives);
      return NextResponse.json({
        aAjouter: plan.aAjouter.length, meresACreer: plan.aCreer.length, aVerifier: plan.aVerifier.length, dejaPresents: plan.dejaPresents,
        horsPeriode: source.horsPeriode, doublons: source.doublons, erreurs: source.erreurs,
        empreinte: plan.empreinte,
        exemples: plan.aAjouter.slice(0, 6).map(ligne => ({
          mere: ligne.nomMere, date: ligne.dateRetenue, source: ligne.dateSource, veaux: ligne.veaux.length,
        })),
        ecarts: plan.aVerifier.map(ligne => ({ mere: ligne.mere, date: ligne.date, motif: ligne.motif })),
      });
    }

    const resultat = await prisma.$transaction(async tx => {
      const plan = await analyser(tx, source, inclureArchives);
      if (plan.empreinte !== empreinte) throw new ApercuObsolete();
      if (plan.aAjouter.length === 0) return { ajoutes: 0, meresCreees: 0 };
      if (plan.aCreer.length > 0) {
        await tx.animal.createMany({
          data: plan.aCreer.map(mere => ({
            ...mere,
            categorie: "VACHE",
            statut: "SORTI",
            race: "INCONNUE",
            notes: "Archive Synel · naissance déclarée dans Synel · date de sortie inconnue",
          })),
        });
      }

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
      return { ajoutes: nouveaux.length, meresCreees: plan.aCreer.length };
    }, { timeout: 45_000 });

    return NextResponse.json(resultat);
  } catch (error) {
    if (error instanceof ApercuObsolete) {
      return NextResponse.json({ error: "Le rapprochement a changé. Relance l’aperçu." }, { status: 409 });
    }
    console.error("[CESAM] Reprise historique Synel", error);
    return NextResponse.json({ error: "L’opération a échoué. Relance l’aperçu avant de réessayer." }, { status: 500 });
  }
}
