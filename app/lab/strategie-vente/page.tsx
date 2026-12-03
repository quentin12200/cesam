"use client";
import {useState} from "react";
import Link from "next/link";
const initial={start:"350",end:"550",gmq:"1.5",cost:"2",count:"20"};
const examples=[{id:1,to:"399",price:"6"},{id:2,to:"450",price:"5.20"},{id:3,to:"550",price:"5"}];
const colors=["#467ba8","#458b80","#9276a9","#a16a38","#64748b"];
const euro=(n:number)=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const num=(n:number)=>n.toLocaleString("fr-FR",{maximumFractionDigits:2});
const signed=(n:number)=>(n>0?"+":"")+euro(n);
const finite=(s:string)=>s.trim()!==""&&Number.isFinite(Number(s));
const inputClass="mt-1 min-h-11 w-full rounded-lg border p-2";
export default function StrategieVentePage(){
 const [v,setV]=useState(initial);
 const [tiers,setTiers]=useState(examples);
 const [nextId,setNextId]=useState(4);
 const [manualWeight,setManualWeight]=useState("421");
 const {start,end,gmq,cost,count}=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,Number(x)])) as Record<keyof typeof initial,number>;
 const ranges=tiers.map((t,i)=>({id:t.id,lo:i===0?start:Number(tiers[i-1].to),hi:i===tiers.length-1?end:Number(t.to),rate:Number(t.price),color:colors[i%colors.length]}));
 const weightsValid=finite(v.start)&&finite(v.end)&&Number.isInteger(start)&&Number.isInteger(end)&&start>0&&end>start&&tiers.length>0&&tiers.every((t,i)=>i===tiers.length-1||finite(t.to))&&ranges.every(t=>Number.isInteger(t.lo)&&Number.isInteger(t.hi)&&t.hi>t.lo&&t.hi<=end);
 const ratesValid=tiers.every(t=>finite(t.price)&&Number(t.price)>0);
 const paramsValid=[v.gmq,v.cost,v.count].every(finite)&&gmq>0&&cost>=0&&Number.isInteger(count)&&count>0;
 const valid=weightsValid&&ratesValid&&paramsValid;
 const base=start*(ranges[0]?.rate??0);
 const calc=(w:number,rate:number)=>w*rate-(w-start)/gmq*cost;
 const points=valid?ranges.flatMap((t,i)=>[t.lo,t.hi-(i===ranges.length-1?0:1)].map(w=>({w,net:calc(w,t.rate),rate:t.rate,group:i}))):[];
 const best=points.reduce<typeof points[number]|null>((b,p)=>!b||p.net>b.net+1e-8||(Math.abs(p.net-b.net)<1e-8&&p.w<b.w)?p:b,null);
 const manualW=Number(manualWeight);
 const manualTier=valid&&finite(manualWeight)&&Number.isInteger(manualW)?ranges.find((t,i)=>manualW>=t.lo&&manualW<=t.hi-(i===ranges.length-1?0:1)):undefined;
 const manual=manualTier?{w:manualW,rate:manualTier.rate,net:calc(manualW,manualTier.rate),days:(manualW-start)/gmq,cost:(manualW-start)/gmq*cost}:null;
 const minY=Math.min(base,...points.map(p=>p.net)),maxY=Math.max(base,...points.map(p=>p.net));
 const x=(w:number)=>52+ (w-start)/Math.max(1,end-start)*600;
 const y=(n:number)=>180-(n-minY)/Math.max(1,maxY-minY)*145;
 const field=(k:keyof typeof initial,label:string)=><label className="block text-sm font-medium">{label}<input type="number" step="any" min={0} value={v[k]} onChange={e=>setV(old=>({...old,[k]:e.target.value}))} className={inputClass}/></label>;
 const changeBoundary=(id:number,value:string)=>setTiers(old=>old.map(t=>t.id===id?{...t,to:value}:t));
 const remove=(i:number)=>setTiers(old=>old.length<=1?old:old.filter((_,j)=>j!==i));
 const add=()=>{const last=ranges[ranges.length-1];if(!valid||last.hi-last.lo<2)return;const boundary=Math.floor((last.lo+last.hi)/2);setTiers(old=>[...old.slice(0,-1),{...old[old.length-1],to:String(boundary)},{id:nextId,to:v.end,price:old[old.length-1].price}]);setNextId(n=>n+1)};
 return <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 pb-24">
 <Link href="/lab" prefetch={false} className="inline-flex min-h-11 items-center font-bold underline">← Retour au Lab</Link>
 <header className="rounded-2xl bg-blue-800 p-4 text-white"><p className="text-xs font-bold">LAB · SIMULATION MANUELLE</p><h1 className="text-2xl font-black">Stratégie de vente des veaux</h1><p>Quel poids me rapporte le plus ?</p></header>
 <section className="space-y-3 rounded-xl border p-4"><h2 className="text-lg font-bold">1. Ma frise de prix</h2><p className="text-sm">Indique le poids actuel, le poids maximum et les tarifs du marchand. Chaque tarif s’applique à tout le poids du veau. Exemples fictifs.</p>
 <div className="grid grid-cols-2 gap-3">{field("start","Poids actuel (kg)")}{field("end","Poids maximum (kg)")}</div>
 {<div className="flex overflow-hidden rounded-lg" aria-label="Frise tarifaire">{ranges.map((t,i)=><div key={t.id} style={{flex:weightsValid?t.hi-t.lo:1,background:t.color}} className="min-w-0 overflow-hidden px-1 py-4 text-center text-white"><p className="font-bold">{finite(tiers[i].price)&&t.rate>0?euro(t.rate):"Tarif à saisir"}</p><p className="text-xs">{weightsValid?`${t.lo}–${t.hi-(i===ranges.length-1?0:1)} kg`:`Palier ${i+1}`}</p></div>)}</div>}
 <div className="space-y-3">{tiers.map((t,i)=><div key={t.id} className="space-y-2 rounded-lg border p-3"><div className="flex items-center justify-between gap-2"><p className="font-bold"><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{background:colors[i%colors.length]}}/>Palier {i+1} · à partir de {i===0?v.start:tiers[i-1].to} kg</p><button disabled={tiers.length===1} onClick={()=>remove(i)} className="rounded border px-3 py-2 disabled:opacity-40" aria-label={"Supprimer le palier "+(i+1)}>×</button></div><div className="grid grid-cols-2 gap-3"><label className="text-sm">Changement de tarif à (kg)<input className={inputClass} type="number" step="1" value={i===tiers.length-1?v.end:t.to} onChange={e=>i===tiers.length-1?setV(old=>({...old,end:e.target.value})):changeBoundary(t.id,e.target.value)}/></label><label className="text-sm">Prix (€/kg)<input className={inputClass} type="number" min="0" step="0.01" value={t.price} onChange={e=>setTiers(old=>old.map(p=>p.id===t.id?{...p,price:e.target.value}:p))}/></label></div>
 {weightsValid&&i<tiers.length-1&&<input aria-label={"Déplacer la limite du palier "+(i+1)} className="w-full accent-blue-700" type="range" min={ranges[i].lo+1} max={ranges[i+1].hi-1} step="1" value={Number(t.to)} onChange={e=>changeBoundary(t.id,e.target.value)}/>}</div>)}</div>
 <button disabled={!valid||ranges[ranges.length-1].hi-ranges[ranges.length-1].lo<2} onClick={add} className="rounded-lg border px-3 py-2 font-bold disabled:opacity-40">+ Ajouter une tranche</button>
 <details className="rounded-lg border p-3"><summary className="cursor-pointer font-bold">Mes paramètres d’élevage</summary><p className="text-sm">{v.gmq} kg/j · {v.cost} €/j · {v.count} veaux</p><div className="grid grid-cols-2 gap-3">{field("gmq","Croissance (kg/j)")}{field("cost","Coût supplémentaire (€/j)")}{field("count","Nombre de veaux")}</div></details>
 <button className="text-sm underline" onClick={()=>{setV(initial);setTiers(examples);setNextId(4);setManualWeight("421")}}>Réinitialiser les exemples</button></section>
 {!valid?<p role="alert" className="rounded-xl border p-4">{!weightsValid?"Vérifie les poids : limites entières, croissantes, comprises entre le poids actuel et le maximum.":!ratesValid?"Renseigne un prix positif dans chaque tranche.":"Vérifie la croissance (positive), le coût journalier (positif ou nul) et le nombre de veaux (entier positif)."} Les résultats réapparaîtront dès que les valeurs seront correctes.</p>:<section className="space-y-4 rounded-xl border p-4" aria-live="polite"><h2 className="text-lg font-bold">2. Quand est-ce que je gagne le plus ?</h2>
 {best&&<div className="rounded-lg bg-green-50 p-4 text-green-900"><p className="font-bold">Meilleur poids simulé : {best.w} kg à {euro(best.rate)}/kg</p><p className="text-2xl font-black">{euro(best.net)} / veau</p><p>{signed(best.net-base)} de plus par veau par rapport à aujourd’hui · {signed((best.net-base)*count)} pour le lot</p><p>{num((best.w-start)/gmq)} jours supplémentaires</p></div>}
 <div className="space-y-3 rounded-xl border p-4">
 <h3 className="font-bold">Et si je vends à un autre poids ?</h3>
 <label className="block text-sm font-medium">Mon poids de vente (kg)<input className={inputClass} type="number" step="1" min={start} max={end} value={manualWeight} onChange={e=>setManualWeight(e.target.value)}/></label>
 {manual&&best?<><div className="grid grid-cols-2 gap-3"><div className="rounded-lg border p-3"><p className="text-sm">Mon choix · {manual.w} kg</p><p className="text-xl font-black">{euro(manual.net)}</p><p className="text-sm">{euro(manual.rate)}/kg · {num(manual.days)} jours</p></div><div className="rounded-lg border p-3"><p className="text-sm">Meilleur poids · {best.w} kg</p><p className="text-xl font-black">{euro(best.net)}</p><p className="text-sm">{euro(best.rate)}/kg · {num((best.w-start)/gmq)} jours</p></div></div>
 <div className="rounded-lg border p-3"><p className="text-sm">Manque à gagner par rapport au meilleur poids</p><p className="text-2xl font-black">{euro(Math.max(0,best.net-manual.net))} / veau</p><p>{euro(Math.max(0,best.net-manual.net)*count)} pour {count} veaux</p><p className="text-sm">{num(Math.abs(best.w-manual.w)/gmq)} jours {best.w>manual.w?"de plus pour atteindre le meilleur poids":best.w<manual.w?"de moins en choisissant le meilleur poids":"d’écart"}</p></div>
 <p className="text-sm">À mon poids : vente brute {euro(manual.w*manual.rate)} − frais supplémentaires {euro(manual.cost)}.</p></>:<p className="text-sm" role="status">Saisis un poids entier entre {start} et {end} kg pour le comparer.</p>}
 </div>
 <p className="text-sm font-bold">Valeur de vente après déduction des frais supplémentaires</p>
 <svg role="img" aria-label="Graphique de la valeur nette par poids avec chutes aux changements de tarif" viewBox="0 0 680 225" className="w-full">
 {ranges.map(t=><rect key={t.id} x={x(t.lo)} y="20" width={x(t.hi)-x(t.lo)} height="160" fill={t.color} opacity=".10"/>)}
 {[0,.5,1].map(f=>{const n=minY+(maxY-minY)*f;return <g key={f}><line x1="52" x2="652" y1={y(n)} y2={y(n)} stroke="currentColor" opacity=".15"/><text x="47" y={y(n)+4} textAnchor="end" fontSize="11" fill="currentColor">{Math.round(n)} €</text></g>})}
 {points.map((p,i)=>i===0?null:<line key={i} x1={x(points[i-1].w)} x2={x(p.w)} y1={y(points[i-1].net)} y2={y(p.net)} stroke={p.group===points[i-1].group?ranges[p.group].color:"#dc6666"} strokeWidth="3" strokeDasharray={p.group===points[i-1].group?undefined:"5 3"}/>)}
 {best&&<circle cx={x(best.w)} cy={y(best.net)} r="6" fill="#249568" stroke="white" strokeWidth="2"/>}
 {manual&&<g><line x1={x(manual.w)} x2={x(manual.w)} y1="20" y2="180" stroke="#2563eb" strokeDasharray="4 4"/><circle cx={x(manual.w)} cy={y(manual.net)} r="9" fill="none" stroke="#2563eb" strokeWidth="2"/></g>}
 {[start,...ranges.map(t=>t.hi)].map((w,i)=><text key={i} x={x(w)} y={199+(i%2)*12} textAnchor="middle" fontSize="11" fill="currentColor">{w} kg</text>)}
 </svg>
 <p className="text-sm">Les pointillés rouges indiquent les changements de tarif. Le point vert indique le meilleur poids parmi les kilos entiers simulés. Le cercle bleu indique ton poids choisi.</p>
 <details className="rounded-lg border p-3"><summary className="cursor-pointer font-bold">Détail par palier</summary>{ranges.map((t,i)=>{const a=t.lo,b=t.hi-(i===ranges.length-1?0:1);const w=calc(b,t.rate)>calc(a,t.rate)?b:a;return <div key={t.id} className="mt-2 border-t pt-2 text-sm"><strong>{a}–{b} kg · {euro(t.rate)}/kg</strong><p>Meilleur poids : {w} kg · {signed(calc(w,t.rate)-base)} / veau · {num((w-start)/gmq)} jours</p></div>})}</details>
 <p className="text-xs">Simulation à tarifs, croissance et coût constants par tranche. Les poids sont entiers. Hors autres charges, risques et valeur des places libérées. Aucune donnée animale lue ou enregistrée.</p></section>}
 </main>;
}
