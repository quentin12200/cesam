import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("le thème Sapin et lin est défini une seule fois, dans globals.css",()=>{
 const css=read("app/globals.css");
 const theme=css.slice(css.indexOf("@theme {"));
 for(const step of [50,100,200,300,400,500,600,700,800,900,950]){
  assert.match(theme,new RegExp(`--color-green-${step}: #[0-9a-f]{6};`));
  assert.match(theme,new RegExp(`--color-gray-${step}: #[0-9a-f]{6};`));
 }
 assert.match(theme,/--color-ocre-500: #c98a2b;/);
 assert.match(css,/--background: #f6f1e7;/);
});

test("la barre du navigateur suit le sapin de l'en-tête",()=>{
 const css=read("app/globals.css");
 const sapin900=css.match(/--color-green-900: (#[0-9a-f]{6});/)[1];
 assert.match(read("app/layout.tsx"),new RegExp(`themeColor: "${sapin900}"`));
 const manifest=JSON.parse(read("public/manifest.json"));
 assert.equal(manifest.theme_color,sapin900);
 assert.match(read("components/CesamShell.tsx"),/<header className="print:hidden bg-green-900 text-white/);
});

test("l'ocre signale les actions « Noter », toujours avec un texte foncé",()=>{
 const nav=read("components/TopNav.tsx");
 assert.match(nav,/fixed bottom-6 right-6[^"]*bg-ocre-500 text-ocre-900[^"]*md:flex/);
 assert.match(nav,/bg-ocre-500 text-ocre-900 shadow-lg/);
 assert.match(read("app/troupeau/TroupeauLigneActions.tsx"),/bg-ocre-500 text-ocre-900/);
 assert.match(read("app/components/NoteVoiceButton.tsx"),/bg-ocre-500 text-ocre-900/);
 // Jamais d'ocre en texte sur fond clair (contraste insuffisant).
 for(const p of ["components/TopNav.tsx","app/troupeau/TroupeauLigneActions.tsx","app/components/NoteVoiceButton.tsx","app/page.tsx"]) assert.doesNotMatch(read(p),/text-ocre-(4|5)00/);
});
