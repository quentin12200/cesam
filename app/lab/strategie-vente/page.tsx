"use client";
import {useState} from "react";
import Link from "next/link";
const initial={poids:"350",prix:"6",gmq:"1.5",cout:"2",nombre:"20"};
const examples=[{id:1,w:"375",p:"5.80"},{id:2,w:"421",p:"5.20"},{id:3,w:"450",p:"5.00"},{id:4,w:"475",p:"4.80"},{id:5,w:"500",p:"4.60"}];
const euro=(n:number)=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const num=(n:number)=>n.toLocaleString("fr-FR",{maximumFractionDigits:2});
const signed=(n:number)=>(n>0?"+":"")+euro(n);
const inputClass="mt-1 w-full min-h-11 rounded-lg border p-2";
const finite=(x:string)=>x.trim()!==""&&Number.isFinite(Number(x));
export default function StrategieVentePage(){
 const [v,setV]=useState(initial);
 const [scenarios,setScenarios]=useState(examples);
 const [nextId,setNextId]=useState(6);
 const {poids,prix,gmq,cout,nombre}=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,Number(x)])) as Record<keyof typeof initial,number>;
 const valid=Object.values(v).every(finite)&&poids>0&&prix>0&&gmq>0&&cout>=0&&Number.isInteger(nombre)&&nombre>0&&scenarios.every(s=>finite(s.w)&&finite(s.p)&&Number(s.w)>=poids&&Number(s.p)>0);
 const base=poids*prix;
 const rows=valid?[{id:0,w:poids,p:prix,days:0,cost:0,net:base},...scenarios.map(s=>{const w=Number(s.w),p=Number(s.p),days=(w-poids)/gmq,cost=days*cout;return {id:s.id,w,p,days,cost,net:w*p-cost};})].sort((a,b)=>a.w-b.w):[];
 const best=rows.reduce<typeof rows[number]|null>((b,r)=>!b||r.net>b.net+.000001||(Math.abs(r.net-b.net)<.000001&&r.days<b.days)?r:b,null);
 const high=Math.max(1,...rows.map(r=>Math.abs(r.net-base)));
 const field=(key:keyof typeof initial,label:string)=><label className="block text-sm font-medium">{label}<input type="number" step="any" min={0} className={inputClass} value={v[key]} onChange={e=>setV(old=>({...old,[key]:e.target.value}))}/></label>;
 return <main className="mx-auto max-w-4xl space-y-4 px-3 py-4 pb-24">
 <Link href="/lab" prefetch={false} className="inline-flex min-h-11 items-center font-bold underline">← Retour au Lab</Link>
 <header className="rounded-2xl bg-blue-800 p-4 text-white"><p className="text-xs font-bold">LAB · SIMULATION MANUELLE</p><h1 className="text-2xl font-black">Stratégie de vente des veaux</h1><p>À quel poids est-ce que je gagne le plus d’argent ?</p></header>
 <section className="space-y-3 rounded-xl border p-4"><h2 className="text-lg font-bold">1. Mon offre aujourd’hui</h2><div className="grid grid-cols-2 gap-3">{field("poids","Poids actuel (kg)")}{field("prix","Prix proposé (€/kg)")}</div>
 <details className="rounded-lg border p-3"><summary className="cursor-pointer font-bold">Paramètres d’élevage</summary><p className="text-sm">{v.gmq} kg/j · {v.cout} €/jour · {v.nombre} veaux</p><div className="grid grid-cols-2 gap-3">{field("gmq","Croissance (kg/j)")}{field("cout","Coût supplémentaire (€/j)")}{field("nombre","Nombre de veaux")}</div></details></section>
 <section className="space-y-3 rounded-xl border p-4"><h2 className="text-lg font-bold">2. Mes possibilités de vente</h2><p className="text-sm">Modifie chaque poids et son prix. Les prix autres que les exemples de 350 kg et 421 kg sont fictifs.</p>
 {scenarios.map(s=><div key={s.id} className="flex items-end gap-2"><label className="min-w-0 flex-1 text-sm">Poids (kg)<input className={inputClass} type="number" min={0} step="any" value={s.w} onChange={e=>setScenarios(old=>old.map(x=>x.id===s.id?{...x,w:e.target.value}:x))}/></label><label className="min-w-0 flex-1 text-sm">Prix (€/kg)<input className={inputClass} type="number" min={0} step="0.01" value={s.p} onChange={e=>setScenarios(old=>old.map(x=>x.id===s.id?{...x,p:e.target.value}:x))}/></label><button aria-label="Supprimer le scénario" className="min-h-11 rounded-lg border px-3" onClick={()=>setScenarios(old=>old.filter(x=>x.id!==s.id))}>×</button></div>)}
 <button className="rounded-lg border px-3 py-2 font-bold" onClick={()=>{setScenarios(old=>[...old,{id:nextId,w:String(Math.max(Number(v.poids)||0,...old.map(s=>Number(s.w)||0))+25),p:""}]);setNextId(n=>n+1)}}>+ Ajouter un poids de vente</button>
 <button className="ml-3 text-sm underline" onClick={()=>{setV(initial);setScenarios(examples);setNextId(6)}}>Réinitialiser</button></section>
 {!valid?<p role="alert" className="rounded-xl border p-4">Vérifie les champs : chaque poids futur doit être au moins égal au poids actuel, les prix et la croissance doivent être positifs, le coût non négatif et le nombre de veaux entier positif.</p>:<section aria-live="polite" className="space-y-4 rounded-xl border p-4"><h2 className="text-lg font-bold">3. Où est-ce que je gagne le plus ?</h2>
 {best&&<div className="rounded-lg bg-green-50 p-4 text-green-900"><p className="font-bold">{best.id===0?"Vendre aujourd’hui":"Meilleur scénario : "+num(best.w)+" kg à "+euro(best.p)+"/kg"}</p><p className="text-2xl font-black">{euro(best.net)} / veau</p><p>{signed(best.net-base)} par veau par rapport à aujourd’hui · {signed((best.net-base)*nombre)} pour le lot</p><p>{num(best.days)} jours supplémentaires</p></div>}
 <p className="text-sm font-bold">Gain ou perte par rapport à aujourd’hui</p><p className="text-xs">À gauche : perte · À droite : gain</p>
 {rows.map(r=><div key={r.id} className="space-y-1"><div className="flex justify-between gap-2 text-sm"><strong>{num(r.w)} kg{r.id===0?" (aujourd’hui)":""} · {euro(r.p)}/kg</strong><strong className={r.net>=base?"text-green-700":"text-red-700"}>{signed(r.net-base)}</strong></div><div className="relative flex h-5 overflow-hidden rounded bg-gray-100"><div className="flex w-1/2 justify-end border-r border-gray-400">{r.net<base&&<div className="h-full bg-red-400" style={{width:100*(base-r.net)/high+"%"}}/>}</div><div className="w-1/2">{r.net>base&&<div className="h-full bg-green-600" style={{width:100*(r.net-base)/high+"%"}}/>}</div></div><details className="text-xs"><summary className="cursor-pointer">Vente nette : {euro(r.net)} · {num(r.days)} jours</summary><p>Vente brute : {euro(r.w*r.p)} · Coût supplémentaire : {euro(r.cost)}</p></details></div>)}
 <p className="text-xs">Meilleur scénario parmi les offres saisies uniquement. Vente nette = prix de vente moins frais supplémentaires depuis aujourd’hui. Hors autres charges, risques et valeur des places libérées. Aucune donnée animale lue ou enregistrée.</p></section>}
 </main>;
}
