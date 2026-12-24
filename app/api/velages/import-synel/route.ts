import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthorizedEmail } from "@/lib/cesam-auth";
import { empreinteSauvegarde } from "@/lib/synel-sauvegarde.mjs";
import { parseSemicolonCsv } from "@/lib/csv";
import { lireVelagesSynel, preparerVelagesSynel, lireLivreBovinsSynel, proposerArchivesLivreSynel } from "@/lib/velages-synel.mjs";

export const maxDuration = 60;

class ApercuObsolete extends Error {}
class SauvegardeObsolete extends Error {}

async function lireSauvegarde(db: Prisma.TransactionClient) {
  const [animaux, velages, veauxVelage] = await Promise.all([
    db.animal.findMany({ orderBy: { id: "asc" } }),
    db.velage.findMany({ orderBy: { id: "asc" } }),
    db.veauVelage.findMany({ orderBy: { id: "asc" } }),
  ]);
  return { animaux, velages, veauxVelage };
}

// Export limité aux trois tables que cet import peut modifier, sans secret ni autre table.
export async function GET(request: Request) {
  if (!await getAuthorizedEmail(request.headers.get("cookie"))) {
    return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  }
  try {
    const donnees = await prisma.$transaction(tx => lireSauvegarde(tx));
    const empreinte = empreinteSauvegarde(donnees);
    const date = new Date().toISOString();
    return new Response(JSON.stringify({ format: "cesam-synel-sauvegarde-v1", date, empreinte,
      effectifs: { animaux: donnees.animaux.length, velages: donnees.velages.length, veauxVelage: donnees.veauxVelage.length }, donnees }), {
      headers: { "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="cesam-sauvegarde-synel-${date.slice(0, 10)}.json"`,
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ error: "Sauvegarde indisponible. Aucun import effectué." }, { status: 500 });
  }
}

type LignesSynel = ReturnType<typeof lireVelagesSynel>;
type LivreSynel = ReturnType<typeof lireLivreBovinsSynel>;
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

async function analyser(db: Prisma.TransactionClient, source: LignesSynel, inclureArchives: boolean, livre: LivreSynel | null) {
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
  const archives: { propositions: Candidate[]; motifs: Map<string, string> } = inclureArchives && livre
    ? proposerArchivesLivreSynel(livre, animaux, source.groupes)
    : { propositions: [], motifs: new Map() };
  const toutesArchives = livre ? proposerArchivesLivreSynel(livre, animaux, source.groupes, { seulementMeres: false }) : null;
  const parIdArchive = new Map(archives.propositions.map(mere => [mere.id, mere]));
  // Garder tous les groupes pour détecter les doubles déclarations, même en dehors de la période d’une mère.
  const lignes = preparerVelagesSynel(source.groupes, [...animaux, ...archives.propositions], velages) as Ligne[];
  const propositionsVelages = lignes.filter((ligne): ligne is Ajout => ligne.etat === "a_ajouter");
  const aAjouter = propositionsVelages.filter(ligne => {
    const archive = parIdArchive.get(ligne.mereId);
    if (!archive) return true;
    const identite = livre?.identites.get(archive.nunati);
    return !!identite && ligne.date > identite.naissance && ligne.date <= identite.sortie! &&
      ligne.dateRetenue > identite.naissance && ligne.dateRetenue <= identite.sortie!;
  });
  const retenus = new Set(aAjouter);
  const aEcartsDateRetenue = propositionsVelages.filter(ligne => !retenus.has(ligne))
    .map(ligne => ({ etat: "a_verifier" as const, mere: parIdArchive.get(ligne.mereId)?.nunati ?? ligne.mereId,
      date: ligne.date, motif: "Date CESAM hors de la période documentée dans le Livre" }));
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
  const aVerifier = [...lignes.filter(ligne => ligne.etat === "a_verifier"), ...aEcartsDateRetenue].map(ligne => ({
    ...ligne,
    motif: archives.motifs.get(ligne.mere) ?? ligne.motif,
  }));
  const preuves = aCreer.map(mere => livre?.identites.get(mere.nunati));
  const empreinte = createHash("sha256").update(JSON.stringify({ aAjouter, aCreer, preuves })).digest("hex");
  return { aAjouter, aCreer, aVerifier, dejaPresents: lignes.length - aAjouter.length - aVerifier.length, empreinte,
    livre: toutesArchives && { identites: livre!.identites.size, dejaPresents: toutesArchives.dejaPresents,
      autresCandidats: toutesArchives.propositions.filter(a => !meresRetenues.has(a.id)).length,
      ecarts: toutesArchives.motifs.size, erreurs: livre!.erreurs.length },
  };
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 512_000) {
    return NextResponse.json({ error: "Le relevé est trop volumineux." }, { status: 413 });
  }

  let source: LignesSynel;
  let mode: "apercu" | "import";
  let empreinte: unknown;
  let sauvegarde: unknown;
  let inclureArchives = false;
  let livre: LivreSynel | null = null;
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
    sauvegarde = body.sauvegarde;
    if (mode === "import" && (typeof sauvegarde !== "string" || !/^[a-f0-9]{64}$/.test(sauvegarde))) throw new Error("Télécharge la sauvegarde avant de confirmer l’import.");
    inclureArchives = body.inclureArchives === true;
    if (typeof body.livreCsv === "string" && body.livreCsv.trim()) {
      if (body.livreCsv.length > 300_000) throw new Error("Le Livre des Bovins est trop volumineux.");
      const lignesLivre = parseSemicolonCsv(body.livreCsv);
      if (lignesLivre.length < 2 || lignesLivre.length > 2501) throw new Error("Le Livre doit contenir 1 à 2 500 animaux.");
      livre = lireLivreBovinsSynel(lignesLivre);
    }
    if (inclureArchives && !livre) throw new Error("Ajoute le CSV Livre des Bovins pour documenter les mères sorties.");
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Relevé illisible." }, { status: 400 });
  }

  try {
    if (mode === "apercu") {
      const plan = await analyser(prisma, source, inclureArchives, livre);
      return NextResponse.json({
        aAjouter: plan.aAjouter.length, meresACreer: plan.aCreer.length, aVerifier: plan.aVerifier.length, dejaPresents: plan.dejaPresents,
        horsPeriode: source.horsPeriode, doublons: source.doublons, erreurs: source.erreurs,
        empreinte: plan.empreinte,
        livre: plan.livre,
        exemplesMeres: plan.aCreer.slice(0, 8).map(m => ({ national: m.nunati, travail: m.nutrav, nom: m.nobovi, naissance: m.danais.toISOString().slice(0, 10) })),
        exemples: plan.aAjouter.slice(0, 6).map(ligne => ({
          mere: ligne.nomMere, date: ligne.dateRetenue, source: ligne.dateSource, veaux: ligne.veaux.length,
        })),
        ecarts: plan.aVerifier.map(ligne => ({ mere: ligne.mere, date: ligne.date, motif: ligne.motif })),
      });
    }

    const resultat = await prisma.$transaction(async tx => {
      const plan = await analyser(tx, source, inclureArchives, livre);
      if (plan.empreinte !== empreinte) throw new ApercuObsolete();
      if (empreinteSauvegarde(await lireSauvegarde(tx)) !== sauvegarde) throw new SauvegardeObsolete();
      if (plan.aAjouter.length === 0) return { ajoutes: 0, meresCreees: 0 };
      if (plan.aCreer.length > 0) {
        await tx.animal.createMany({
          data: plan.aCreer.map(mere => ({
            ...mere,
            categorie: "VACHE",
            statut: "SORTI",
            race: "INCONNUE",
            notes: "Archive Synel · date de sortie déclarée : " + livre?.identites.get(mere.nunati)?.sortie + " · lot " + plan.empreinte.slice(0, 16),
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
        notes: "Historique Synel · date déclarée " + ligne.date + " · date retenue : " + ligne.dateSource + " · lot " + plan.empreinte.slice(0, 16),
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
    if (error instanceof SauvegardeObsolete) {
      return NextResponse.json({ error: "Les fiches ont changé depuis la sauvegarde. Relance l’aperçu et télécharge une nouvelle copie." }, { status: 409 });
    }
    if (error instanceof ApercuObsolete) {
      return NextResponse.json({ error: "Le rapprochement a changé. Relance l’aperçu." }, { status: 409 });
    }
    console.error("[CESAM] Reprise historique Synel", error);
    return NextResponse.json({ error: "L’opération a échoué. Relance l’aperçu avant de réessayer." }, { status: 500 });
  }
}
