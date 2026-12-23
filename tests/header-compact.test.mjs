import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('single header: menu and search share row, mobile retains bottom navigation',()=>{
 const shell=read('components/CesamShell.tsx'),nav=read('components/TopNav.tsx'),search=read('app/components/QuickSearch.tsx');
 assert.match(shell,/<TopNav search=\{<QuickSearch \/>\} actions=\{<><GlobalScanner \/><NoteVoiceButton \/><LogoutButton \/><\/>\}/);
 assert.doesNotMatch(shell,/<GlobalSettingsButton\b|Samuel &amp;/);
 assert.match(nav,/aria-label="Menu"[\s\S]*?\{search\}[\s\S]*?aria-label="Menu principal"[\s\S]*?\{actions\}/);
 assert.match(nav,/fixed inset-x-0 bottom-0[\s\S]*?md:static/);
 assert.match(search,/role="combobox"/);assert.doesNotMatch(search,/mobileOpen/);
 assert.match(read('app/config/page.tsx'),/<GlobalSettingsButton variant="page"/);
});
test('heat and return use compact design by default in animal record',()=>{
 for(const name of ['ActiveHeatAction','HeatReturnReminder'])assert.match(read('app/components/'+name+'.tsx'),/compact = variant === "animal"/);
});
