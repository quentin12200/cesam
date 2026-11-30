#!/usr/bin/env node
// Captures d'écran connectées (téléphone + ordinateur) de l'aperçu local.
// Usage : node .claude/skills/cesam-apercu/scripts/captures.cjs <dossier-sortie> [port] [chemin...]
// Exemple : captures.cjs /tmp/apercu/captures 3124 / /troupeau /sanitaire
// Le cookie est signé avec le secret local de lancer.cjs : il ne vaut rien ailleurs.

const { createHmac } = require("node:crypto");
const { mkdirSync } = require("node:fs");
const { resolve } = require("node:path");
const { chromium } = require("playwright");

const [sortie, port = "3124", ...chemins] = process.argv.slice(2);
if (!sortie) {
  console.error("Usage : captures.cjs <dossier-sortie> [port] [chemin...]");
  process.exit(1);
}
const base = `http://127.0.0.1:${port}`;
const pages = chemins.length > 0 ? chemins : ["/"];
mkdirSync(sortie, { recursive: true });

function jeton() {
  const enc = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const data = `${enc({ alg: "HS256" })}.${enc({ email: "gaec.cesam@gmail.com", iss: "cesam", iat: now, exp: now + 3600 })}`;
  return `${data}.${createHmac("sha256", "apercu-local-uniquement-pas-un-vrai-secret").update(data).digest("base64url")}`;
}

(async () => {
  const browser = await chromium.launch();
  const erreurs = [];
  for (const [nom, viewport] of [["telephone", { width: 390, height: 844 }], ["ordinateur", { width: 1280, height: 900 }]]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    await context.addCookies([{ name: "cesam_session", value: jeton(), url: base }]);
    // Saute l'écran d'ouverture « CESAM ouvre-toi » et le message LAB déjà vu.
    await context.addInitScript(() => {
      sessionStorage.setItem("splashDone", "1");
      localStorage.setItem("cesam-lab-bienvenue-celine", "1");
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => erreurs.push(`${nom} : ${error.message}`));
    for (const chemin of pages) {
      await page.goto(base + chemin, { waitUntil: "networkidle", timeout: 180000 });
      await page.waitForTimeout(800);
      const fichier = resolve(sortie, `${nom}${chemin === "/" ? "-accueil" : chemin.replace(/[^a-z0-9]+/gi, "-")}.png`);
      await page.screenshot({ path: fichier, fullPage: true });
      console.log(fichier);
    }
    await context.close();
  }
  await browser.close();
  if (erreurs.length > 0) {
    console.error("Erreurs dans la page :\n" + erreurs.join("\n"));
    process.exit(1);
  }
})();
