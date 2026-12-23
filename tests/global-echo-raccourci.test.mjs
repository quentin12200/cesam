import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("global plus opens the usual echo session directly and removes weighing and trimming shortcuts",()=>{
 const menu=read("components/GlobalQuickActions.tsx");
 assert.match(menu,/href: "\/reproduction\?filtre=JAUNE&action=echos"/);
 assert.doesNotMatch(menu,/\/parage\?|\/troupeau\/pesee/);
 assert.match(menu,/fetch\("\/api\/reproduction\?resume=echos"/);
 assert.match(menu,/setEchoBadge\("—"\)/);
});
test("badge counts exactly the same eligibility as the reproduction echo filter",()=>{
 const api=read("app/api/reproduction/route.ts");
 const page=read("app/reproduction/page.tsx");
 assert.match(api,/count:result\.vaches\.filter\(v=>v\.aEchographier\)\.length/);
 assert.match(api,/getReproductionListData\(\)/);
 assert.match(page,/filterEtat === "JAUNE"\s*\? vachesAvecEtat\.filter\(\(v\) => v\.aEchographier\)/);
 assert.match(page,/setFilterEtat\(initialFiltre\)/);
});

test("the one-shot shortcut waits for the eligible cows, opens the usual session, and consumes the action",()=>{
 const page=read("app/reproduction/page.tsx");
 assert.match(page,/searchParams\.get\("action"\) === "echos"/);
 assert.match(page,/if \(loading \|\| echoShortcutHandled\.current\) return/);
 assert.match(page,/const cows=vaches\.filter\(v=>cibles\.length\?cibles\.includes\(v\.nutrav\):v\.aEchographier\)/);
 assert.match(page,/params\.delete\("cibles"\)/);
 assert.match(page,/setEchoSessionCows\(cows\)/);
 assert.match(page,/params\.delete\("action"\)/);
 assert.match(page,/Aucune échographie à faire/);
 assert.match(page,/if \(echoSessionFromShortcut\.current\)/);
 assert.match(page,/completeToOrigin\(confirmation\)/);
});
