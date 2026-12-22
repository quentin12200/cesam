import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("menu principal : quatre destinations du quotidien, Noter au centre, le reste dans Menu",()=>{
 const nav=read("components/TopNav.tsx");
 assert.match(nav,/aria-label="Menu principal"/);
 for(const label of ["Ma journée","Troupeau","Noter","Santé","Menu"]) assert.match(nav,new RegExp(label));
 // Téléphone : barre en bas ; ordinateur : dans l'en-tête.
 assert.match(nav,/fixed inset-x-0 bottom-0[^"]*md:static/);
 // Finances et Paramètres restent accessibles depuis « Menu ».
 assert.match(nav,/href: "\/finances"/);
 assert.match(nav,/href: "\/config"/);
 assert.match(nav,/href: "\/soutien"/);
 // Les panneaux sortent de l'en-tête pour passer au-dessus de toute la page.
 assert.match(nav,/createPortal\(/);
 assert.match(nav,/event\.key === "Escape"/);
 assert.match(nav,/useActionRapide\(\)/);
});

test("le bouton Noter réutilise le choix d'animal des actions rapides",()=>{
 const quick=read("app/components/AccueilQuickActions.tsx");
 assert.match(quick,/export function useActionRapide\(\)/);
 assert.match(quick,/openReproductionModal/);
 assert.match(quick,/const \{ ouvrir, picker \} = useActionRapide\(\);/);
});

test("la page garde de la place pour la barre du bas sur téléphone",()=>{
 assert.match(read("components/CesamShell.tsx"),/<main className="flex-1 overflow-auto pb-\[calc\(5rem\+env\(safe-area-inset-bottom\)\)\] md:pb-0 print:pb-0">/);
});

test("Ma journée : aujourd'hui, cette semaine, puis le fond replié, sans rouge d'alarme",()=>{
 const home=read("app/page.tsx");
 const render=home.slice(home.indexOf('<div className="mx-auto max-w-2xl space-y-6 p-4 md:max-w-3xl">'));
 assert.ok(render.length>0);
 assert.match(render,/<AccueilBonjour aujourdhui=\{nbAujourdhui\} semaine=\{nbSemaine\} \/>/);
 const today=render.indexOf('id="accueil-aujourdhui"'), week=render.indexOf('id="accueil-cette-semaine"'), later=render.indexOf('data-layout-section="accueil-a-suivre"');
 assert.ok(today>0&&week>today&&later>week);
 assert.match(render,/<details[\s\S]*Vaches vides depuis longtemps/);
 assert.doesNotMatch(render,/(bg|text|border)-red-/);
 // Aucun texte affiché ne parle d'« urgence » (les noms de variables ne comptent pas).
 // « sans urgence » est voulu : il rassure.
 const visible=render.replaceAll("sans urgence","");
 assert.doesNotMatch(visible,/(titre|detail|messageVide|sousTitre)="[^"]*urgen/i);
 assert.doesNotMatch(visible,/>[^<{}]*urgen/i);
 assert.doesNotMatch(home,/AccueilTodoSection/);
});

test("le résumé du jour reste calme",()=>{
 const hello=read("app/components/AccueilBonjour.tsx");
 assert.match(hello,/Rien de prévu pour l'instant\. Le troupeau est à jour\./);
 assert.match(hello,/Rien qui presse aujourd'hui\./);
 assert.match(hello,/Le reste peut attendre\./);
 const blocks=read("app/components/JourneeBlocs.tsx");
 assert.doesNotMatch(blocks,/red-/);
});

test("le + ouvre cinq actions en éventail sans supprimer les raccourcis d'accueil", () => {
  const nav = read("components/TopNav.tsx");
  const actions = nav.slice(nav.indexOf("const NOTER_ACTIONS"), nav.indexOf("const COLLER_ORDONNANCE"));
  assert.deepEqual([...actions.matchAll(/label: "([^"]+)"/g)].map(([,label]) => label),
    ["Vêlage", "Saillie / IA", "Chaleur", "Pesée", "Événement"]);
  assert.match(nav, /<FanQuickActions anchor=\{fanAnchor\} corner=\{desktopFan\}/);
  assert.match(nav, /\/troupeau\/pesee.*animal=/s);
  assert.match(read("app/page.tsx"), /<AccueilQuickActions\s*\/>/);
  const component = read("components/FanQuickActions.tsx");
  assert.match(component, /showModal\(\)/);
  assert.match(component, /onCancel=/);
  assert.match(read("components/FanQuickActions.module.css"), /prefers-reduced-motion: reduce/);
});


test("ordinateur : navigation centrée et + flottant ; sortie dans Gestion, parage dans Santé", () => {
  const nav = read("components/TopNav.tsx");
  assert.match(nav, /md:justify-center/);
  assert.match(nav, /fixed bottom-6 right-6[^"]*md:flex/);
  const troupeau = nav.slice(nav.indexOf('title: "Troupeau"'), nav.indexOf('title: "Reproduction"'));
  const gestion = nav.slice(nav.indexOf('title: "Gestion"'), nav.indexOf("const MENU_UTILITIES"));
  const sante = nav.slice(nav.indexOf('title: "Santé"'), nav.indexOf('title: "Gestion"'));
  assert.match(gestion, /\/finances\?nouvelle=choix.*Sortie d’animaux/);
  assert.doesNotMatch(troupeau, /label: "Parage"/);
  assert.match(sante, /\/parage.*Parage/);
});

test("ordinateur : une colonne dans l'ordre des actions ; mobile : l'éventail reste", () => {
  const nav = read("components/TopNav.tsx");
  assert.match(nav, /const NOTER_ORDRE_MOBILE = \["chaleur", "saillie", "velage", "evenement", "pesee"\]/);
  assert.match(nav, /desktopFan\s*\? Object.values\(NOTER_ACTIONS\)\s*:\s*NOTER_ORDRE_MOBILE.map/);
  const component = read("components/FanQuickActions.tsx");
  assert.match(component, /place && corner && \([\s\S]*<ul[\s\S]*flex-col[\s\S]*\[\.\.\.actions, \.\.\.raccourcisSecondaires\]\.map/);
  assert.match(component, /place && !corner && actions.map[\s\S]*fanSpread\[index\]/);
  assert.doesNotMatch(component, /cornerSpread/);
});


test("l’ajout au parage et la liste sont accessibles de trois endroits", () => {
  const nav = read("components/TopNav.tsx");
  assert.match(nav, /href: "\/parage\?ajouter=1", label: "Parage"/);
  assert.match(nav, /raccourcisSecondaires=\{raccourcisSecondaires\}/);
  assert.match(read("app/parage/page.tsx"), /ouvrirSaisie=\{ajouter === "1"\}/);
  const formulaire = read("app/parage/ParageClient.tsx");
  assert.match(formulaire, /Voir la liste complète/);
  assert.match(formulaire, /id="liste-parage"/);
  assert.match(read("app/sanitaire/page.tsx"), /href="\/parage\?returnTo=%2Fsanitaire#liste-parage"[\s\S]*?Liste de parage/);
});

test("Menu : cinq univers, tous les anciens liens et utilitaires, deux mises en page", () => {
  const nav = read("components/TopNav.tsx");
  const groups = nav.slice(nav.indexOf("const MENU_GROUPS"), nav.indexOf("const MENU_UTILITIES"));
  assert.deepEqual([...groups.matchAll(/title: "([^"]+)"/g)].map(([, title]) => title),
    ["Troupeau", "Reproduction", "Croissance", "Santé", "Gestion"]);
  const links = [...nav.slice(nav.indexOf("const MENU_GROUPS"), nav.indexOf("function isActive")).matchAll(/href: "([^"]+)"/g)].map(([, href]) => href);
  assert.equal(links.length, new Set(links).size);
  for (const href of ["/troupeau","/reproduction","/reproduction/calendrier","/velage","/troupeau/identification","/troupeau/pesee","/finances?nouvelle=choix","/troupeau/sevrage","/taureaux","/troupeau/genealogie","/sanitaire","/sanitaire/vaccins","/parage","/pharmacie","/ordonnances","/sanitaire/carnet","/finances","/config","/soutien","/stabulation","/reproduction?filtre=JAUNE"]) assert.ok(links.includes(href), href);
  assert.match(nav, /<IconBubble icon=\{Menu\} active=\{plusActive\} \/>/);
  assert.match(nav, /setMobileGroup\(open \? null : title\)/);
  assert.match(nav, /selected\.links/);
  assert.match(nav, /renderLinks\(MENU_UTILITIES\)/);
  assert.match(nav, /showModal\(\)/);
  assert.match(read("components/NavigationDrawer.module.css"), /prefers-reduced-motion: reduce/);
});

test("Menu à gauche, actions rapides au centre sur téléphone", () => {
  const nav = read("components/TopNav.tsx");
  assert.ok(nav.indexOf("<IconBubble icon={Menu}") < nav.indexOf("{[JOURNEE].map"));
  assert.ok(nav.indexOf("{[JOURNEE].map") < nav.indexOf('aria-label="Ouvrir les actions rapides"'));
  assert.ok(nav.indexOf('aria-label="Ouvrir les actions rapides"') < nav.indexOf("{[TROUPEAU].map"));
  assert.match(nav, /md:absolute md:left-3 md:top-1.5/);
  assert.match(nav, /fixed inset-y-0 left-0 right-auto/);
  assert.match(read("components/NavigationDrawer.module.css"), /translateX\(-100%\)/);
});

test("Échographies et Pesées ouvrent les saisies et historiques sans perdre les liens historiques",()=>{
  const nav=read("components/TopNav.tsx");
  assert.match(nav,/label: "Échographies",[^\n]*submenu:[\s\S]*?primaryLabel: "Échographies à faire"[\s\S]*?href: "\/reproduction\/echographies"/);
  assert.match(nav,/label: "Pesées",[^\n]*submenu:[\s\S]*?primaryLabel: "Faire une pesée"[\s\S]*?href: "\/troupeau\/pesee\/sessions"/);
  assert.match(nav,/href: "\/troupeau\/gmq", label: "GMQ et poids"/);
  assert.match(nav,/renderLinks\(\[\{ href, label: submenu.primaryLabel, icon: Icon \}, \.\.\.submenu.links\]/);
});
