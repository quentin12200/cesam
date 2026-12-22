import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("global plus links straight to the echo list and removes weighing and trimming shortcuts",()=>{
 const menu=read("components/GlobalQuickActions.tsx");
 assert.match(menu,/href: "\/reproduction\?filtre=JAUNE"/);
 assert.doesNotMatch(menu,/\/parage\?|\/troupeau\/pesee/);
 assert.match(menu,/fetch\("\/api\/reproduction\?resume=echos"/);
 assert.match(menu,/setEchoBadge\("—"\)/);
});
test("badge counts exactly the same eligibility as the reproduction echo filter",()=>{
 const api=read("app/api/reproduction/route.ts");
 const page=read("app/reproduction/page.tsx");
 assert.match(api,/count: result\.filter\(v => v\.aEchographier\)\.length/);
 assert.match(page,/filterEtat === "JAUNE"\s*\? vachesAvecEtat\.filter\(\(v\) => v\.aEchographier\)/);
 assert.match(page,/setFilterEtat\(initialFiltre\)/);
});
