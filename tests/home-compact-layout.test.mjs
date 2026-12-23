import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('today dashboard exposes echo and heat counts, scheduled links precede calendar',()=>{
 const s=read('app/components/AccueilV4Live.tsx');
 const hero=s.slice(s.indexOf('<section className="hero">'),s.indexOf('<div className="dashboard">'));
 assert.match(hero,/echoTask\.href/);assert.match(hero,/echoTask\.count/);assert.match(hero,/heatCount/);assert.match(hero,/lateNumbers\.join/);
 const aside=s.slice(s.indexOf('<aside className="aside">'),s.indexOf('</aside>'));
 assert.ok(aside.indexOf('className="weeklist"')<aside.indexOf('className="vaccines"'));assert.ok(aside.indexOf('className="vaccines"')<aside.indexOf('className="timeline"'));
 assert.match(s,/groupesPriorites\.filter\(g=>g\.kind==="velage"\)/);
 const server=read('app/page.tsx');assert.match(server,/heatObserved=\{data\.activeHeats\.length\}/);assert.match(server,/heatReturns=\{data\.heatReturnReminders\.length\}/);
});
