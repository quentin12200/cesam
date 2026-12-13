import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("le résumé chiffré est en haut de la page et ses nombres filtrent le tableau",()=>{
 const page=read("app/troupeau/page.tsx");
 assert.ok(page.indexOf("<TroupeauResume")>0 && page.indexOf("<TroupeauResume")<page.indexOf("<TroupeauFilters"));
 assert.match(page,/compterFacettes\(/);
 assert.match(page,/select: FACETTE_SELECT/);
 const resume=read("app/troupeau/TroupeauResume.tsx");
 assert.match(resume,/<details[\s\S]*<summary/);
 assert.doesNotMatch(resume,/Filtrer par catégorie/);
 assert.match(resume,/updateTroupeauSearchParams\(/);
 assert.match(resume,/aria-pressed=\{actif\}/);
 assert.match(resume,/disabled=\{!actif && (item|tuile)\.total === 0\}/);
 for(const label of ["Vêlages proches","Termes dépassés","Gestantes","À écho","Vides confirmées","Statut à renseigner","Soins en cours","Non sevrés","Tout afficher"]) assert.match(resume,new RegExp(label));
 // Mini-graphique : légende avec libellés et nombres, coupé pour l'impression, animations coupées si demandé.
 assert.match(resume,/role="img"/);
 assert.match(resume,/aria-label="Légende de la composition"/);
 assert.match(resume,/print:hidden/);
 assert.match(resume,/prefers-reduced-motion: reduce/);
});

test("chaque ligne et chaque carte portent la couleur de leur état de reproduction",()=>{
 assert.match(read("app/troupeau/TroupeauTableau.tsx"),/border-l-4 px-2 py-(?:1\.5|2\.5) text-center print:hidden \$\{etat \? REPRO_LISERE\[etat\]/);
 assert.match(read("app/troupeau/TroupeauMobileList.tsx"),/REPRO_BARRE\[reproduction\]/);
});

test("actions rapides par animal sur ordinateur, dans un panneau qui sort du tableau",()=>{
 const table=read("app/troupeau/TroupeauTableau.tsx");
 assert.match(table,/<TroupeauLigneActions animal=\{animal\} \/>/);
 const actions=read("app/troupeau/TroupeauLigneActions.tsx");
 assert.match(actions,/createPortal\(/);
 assert.match(actions,/<QuickActionsBar[\s\S]*inlineActions/);
 assert.match(actions,/event\.key === "Escape"/);
 assert.match(actions,/Modifier le père/);
});

test("recherche instantanée sans écraser la saisie en cours",()=>{
 const filters=read("app/troupeau/TroupeauFilters.tsx");
 assert.match(filters,/window\.setTimeout\([\s\S]*350\)/);
 assert.match(filters,/dernierEnvoi\.current/);
 assert.match(filters,/router\.replace\(filterUrl\(next\), \{ scroll: false \}\)/);
});

test("l'alerte des velles reste visible mais sans rouge ni « URGENT »",()=>{
 const page=read("app/troupeau/page.tsx");
 const bloc=page.slice(page.indexOf("vellesUrgentes.length > 0 && ("),page.indexOf("<TroupeauFilters"));
 assert.match(bloc,/à vendre bientôt/);
 assert.doesNotMatch(bloc,/red-|URGENT|RAPIDEMENT|animate-pulse/);
});
