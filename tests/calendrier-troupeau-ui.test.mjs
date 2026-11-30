import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("un bouton calendrier dans l'en-tête, sur toutes les pages",()=>{
 const shell=read("components/CesamShell.tsx");
 const header=shell.slice(shell.indexOf("<header"),shell.indexOf("</header>"));
 assert.match(header,/href="\/calendrier"/);
 assert.match(header,/aria-label="Calendrier du troupeau"/);
});

test("le calendrier reprend exactement le chargement du tableau vaccinal",()=>{
 const page=read("app/sanitaire/vaccins/page.tsx");
 const data=read("lib/calendrier-troupeau-data.ts");
 for(const motif of [/vaccinations: \{.*?\} \},/, /traitements: \{ where: \{ medicament: \{ categorie: "VACCIN" \} \}.*?\} \},/, /where: \{ OR: \[\{ categorie: "VACCIN", actif: true \}.*?\] \}/]){
  const original=page.match(motif)?.[0];
  assert.ok(original,String(motif));
  assert.ok(data.includes(original),"divergence avec le tableau vaccinal : "+original);
 }
 assert.match(data,/extraireActionsPrevues\(grille\)/);
 assert.match(data,/syncAutomaticEchoRequests\(\)/);
});

test("vue mois avec la liste du jour, vue liste, filtres par catégorie",()=>{
 const client=read("app/calendrier/CalendrierClient.tsx");
 assert.match(client,/useState<"mois" \| "liste">\("mois"\)/);
 assert.match(client,/aria-label="Événements du jour choisi"/);
 assert.match(client,/aria-label="Catégories affichées"/);
 assert.match(client,/Rien de prévu ce jour-là\./);
 assert.match(client,/aria-label="Mois précédent"/);
 assert.match(client,/aria-label="Mois suivant"/);
 // Couleur jamais seule : légende avec libellés, pastilles décrites par aria-label du jour.
 assert.match(client,/\{categorie\.label\}/);
 assert.doesNotMatch(client,/red-|URGENT/);
});
