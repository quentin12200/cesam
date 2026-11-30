#!/usr/bin/env node
// Lance `next dev` sur la base d'aperçu jetable, avec un secret de session local.
// Usage : node .claude/skills/cesam-apercu/scripts/lancer.cjs <dossier-jetable> [port]
//         ajouter --lab pour simuler la préversion LAB (bandeau, message de Céline) :
//         dans ce mode le garde-fou bloque la base, seules les pages sans données
//         (ex. /login) s'affichent correctement.

const { spawn } = require("node:child_process");
const { existsSync, readdirSync } = require("node:fs");
const { resolve } = require("node:path");

const args = process.argv.slice(2);
const lab = args.includes("--lab");
const [dossier, port = "3124"] = args.filter((arg) => arg !== "--lab");
if (!dossier) {
  console.error("Usage : lancer.cjs <dossier-jetable> [port] [--lab]");
  process.exit(1);
}
const racine = resolve(__dirname, "../../../..");
// Next charge tout seul les fichiers .env : on refuse de démarrer s'il y en a un,
// pour ne jamais risquer d'ouvrir une vraie base.
const envFiles = readdirSync(racine).filter((name) => /^\.env(?:$|\.)/.test(name) && ![".env.example", ".env.template"].includes(name));
if (envFiles.length > 0) throw new Error(`Fichier(s) ${envFiles.join(", ")} présent(s) : aperçu refusé`);
const fichier = resolve(dossier, "apercu.db");
if (!existsSync(fichier)) throw new Error(`Base absente : lancer d'abord preparer-base.cjs ${dossier}`);

const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  NODE_ENV: "development",
  NEXT_TELEMETRY_DISABLED: "1",
  DATABASE_URL: `file:${fichier}`,
  CESAM_SESSION_SECRET: "apercu-local-uniquement-pas-un-vrai-secret",
  ...(lab ? { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "labo" } : {}),
};
const child = spawn(process.execPath, [resolve(racine, "node_modules/next/dist/bin/next"), "dev", "--port", port], {
  cwd: racine,
  env,
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 1));
