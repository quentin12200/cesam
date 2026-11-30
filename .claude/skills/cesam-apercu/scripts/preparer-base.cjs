#!/usr/bin/env node
// Crée une base SQLite JETABLE pour l'aperçu local, à partir de prisma/schema.prisma,
// puis la remplit d'animaux inventés couvrant chaque bloc de l'accueil.
// Usage : node .claude/skills/cesam-apercu/scripts/preparer-base.cjs <dossier-jetable>
// Ne parle jamais à Turso : seule une adresse file: est acceptée.

const { execFileSync } = require("node:child_process");
const { existsSync, mkdirSync, rmSync } = require("node:fs");
const { resolve } = require("node:path");

const dossier = process.argv[2];
if (!dossier) {
  console.error("Usage : preparer-base.cjs <dossier-jetable>");
  process.exit(1);
}
const racine = resolve(__dirname, "../../../..");
if (resolve(dossier).startsWith(racine + "/prisma")) throw new Error("Ne pas écrire dans prisma/ : utiliser un dossier jetable");
mkdirSync(dossier, { recursive: true });
const fichier = resolve(dossier, "apercu.db");
for (const suffixe of ["", "-journal", "-wal", "-shm"]) rmSync(fichier + suffixe, { force: true });
const url = `file:${fichier}`;

const env = { ...process.env, DATABASE_URL: url };
delete env.TURSO_AUTH_TOKEN;
delete env.VERCEL_ENV;
execFileSync("npx", ["prisma", "db", "push", "--accept-data-loss"], { cwd: racine, env, stdio: "inherit" });
if (!existsSync(fichier)) throw new Error("Base non créée");

const { PrismaClient } = require(resolve(racine, "node_modules/@prisma/client"));
const { PrismaLibSql } = require(resolve(racine, "node_modules/@prisma/adapter-libsql"));
const prisma = new PrismaClient({ adapter: new PrismaLibSql({ url }) });

const JOUR = 86400000;
const maintenant = Date.now();
const d = (n) => new Date(maintenant + n * JOUR);
let numero = 1;

async function animal({ nom = null, naissance = d(-1500), sexe = "F", genisse = false, echo = false, boucle = true } = {}) {
  const n = String(numero++).padStart(4, "0");
  return prisma.animal.create({
    data: { nunati: `FR99000${n}`, nutrav: n, nobovi: nom, danais: naissance, sexbov: sexe, estGenisse: genisse, aEchographier: echo, boucleFaite: boucle },
  });
}

async function gestante(nom, termeDansJours) {
  const vache = await animal({ nom });
  const saillie = await prisma.saillie.create({ data: { animalId: vache.id, date: d(termeDansJours - 285), type: "IA" } });
  await prisma.gestation.create({ data: { saillieId: saillie.id, etat: "VERT", dateVelagePrevue: d(termeDansJours) } });
}

(async () => {
  // Vêlages proches, capteurs à poser, bolus pré-vêlage, génisses à rapatrier.
  for (const [nom, terme] of [["Lilas", 2], ["Prairie", 5], ["Noisette", 30], ["Bergamote", 35], ["Cannelle", 60], ["Sauge", 120]]) {
    await gestante(nom, terme);
  }
  // Chaleurs observées il y a quelques heures.
  for (const nom of ["Violette", "Rosée"]) {
    const vache = await animal({ nom });
    await prisma.chaleur.create({ data: { animalId: vache.id, date: d(-0.3) } });
  }
  // Échographies à faire.
  for (const nom of ["Myrtille", "Capucine"]) await animal({ nom, echo: true });
  // Vache vide depuis longtemps.
  const vide = await animal({ nom: "Opale" });
  await prisma.velage.create({ data: { vacheId: vide.id, date: d(-260) } });
  // Veau à boucler (né il y a 18 jours).
  const mere = await animal({ nom: "Brune" });
  const veau = await animal({ naissance: d(-18), sexe: "M", boucle: false });
  await prisma.velage.create({ data: { vacheId: mere.id, veauId: veau.id, date: d(-18) } });
  // Événement sanitaire non clôturé.
  const malade = await animal({ nom: "Perle" });
  await prisma.evenementSanitaire.create({ data: { animalId: malade.id, type: "Boiterie", date: d(-1) } });
  // Jeunes génisses, jamais pesées.
  for (let i = 0; i < 6; i++) await animal({ naissance: d(-200 - i * 30), genisse: true });
  for (let i = 1; i <= 4; i++) await prisma.capteurVelage.create({ data: { numero: i, actif: false } });
  await prisma.noteTerrain.create({ data: { texte: "Vérifier la clôture du pré du bas" } });

  console.log(`Base d'aperçu prête : ${url} (${await prisma.animal.count()} animaux inventés)`);
  await prisma.$disconnect();
})().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
