import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("le message bac à sable de Céline n'apparaît que sur la version LAB",()=>{
 const banner=read("components/EnvironmentBanner.tsx");
 assert.match(banner,/if \(environment !== "beta" && environment !== "lab"\) return null;/);
 assert.match(banner,/\{environment === "lab" && <LabWelcome \/>\}/);
 assert.doesNotMatch(read("components/CesamShell.tsx"),/LabWelcome/);
 assert.doesNotMatch(read("app/layout.tsx"),/LabWelcome/);
});

test("le message s'adresse à Céline, s'affiche une fois et se ferme au clavier",()=>{
 const welcome=read("components/LabWelcome.tsx");
 assert.match(welcome,/Coucou Céline/);
 assert.match(welcome,/bac à sable/);
 assert.match(welcome,/Le vrai troupeau ne bouge pas/);
 assert.match(welcome,/localStorage\.getItem\(STORAGE_KEY\) === "1"/);
 assert.match(welcome,/localStorage\.setItem\(STORAGE_KEY, "1"\)/);
 assert.match(welcome,/role="dialog"/);
 assert.match(welcome,/aria-modal="true"/);
 assert.match(welcome,/event\.key === "Escape"/);
 assert.doesNotMatch(welcome,/fetch\(|\/api\/|prisma/);
});

test("l'animation respecte le réglage « réduire les animations »",()=>{
 const css=read("app/globals.css");
 const reduced=css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
 assert.match(reduced,/\.cesam-lab-welcome-overlay \* \{ animation: none !important; \}/);
});
