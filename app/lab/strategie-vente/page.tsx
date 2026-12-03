"use client";
import { useState } from "react";
import Link from "next/link";
const initial = { poids:"350", prix:"6", gmq:"1.5", cout:"2", nombre:"20", max:"550" };
const tiers = [{id:1,min:"300",prix:"6.20"},{id:2,min:"350",prix:"6"},{id:3,min:"400",prix:"5.20"},{id:4,min:"450",prix:"5"},{id:5,min:"500",prix:"4.80"}];
const euro=(n:number)=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const num=(n:number)=>n.toLocaleString("fr-FR",{maximumFractionDigits:2});
const signed=(n:number)=>(n>0?"+":"")+euro(n);
const inputClass="mt-1 w-full min-h-11 rounded-lg border p-2";
export default function StrategieVentePage(){
 const [v,setV]=useState(initial);
 const [paliers,setPaliers]=useState(tiers);
 const [nextId,setNextId]=useState(6);
 const {poids,prix,gmq,cout,nombre,max}=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,Number(x)])) as Record<keyof typeof initial,number>;
 const sorted=paliers.map(p=>({...p,lo:Number(p.min),rate:Number(p.prix)})).sort((a,b)=>a.lo-b.lo);
 const valid=Object.values(v).every(x=>x.trim()!==""&&Number.isFinite(Number(x)))&&poids>0&&prix>=0&&gmq>0&&cout>=0&&Number.isInteger(nombre)&&nombre>0&&Number.isInteger(max)&&max>=Math.ceil(poids)&&sorted.length>0&&sorted.every((p,i)=>p.min.trim()!==""&&p.prix.trim()!==""&&Number.isInteger(p.lo)&&p.lo>=0&&Number.isFinite(p.rate)&&p.rate>=0&&(i===0||p.lo>sorted[i-1].lo));
 const immediate=poids*prix;
 const rows=valid?sorted.map((p,i)=>{
 const lo=Math.max(Math.ceil(poids),p.lo);
 const hi=Math.min(max,i+1<sorted.length?sorted[i+1].lo-1:max);
 if(lo>hi)return null;
 const w=p.rate>=cout/gmq?hi:lo;
 const days=(w-poids)/gmq;
 const cost=days*cout;
 return {...p,w,days,cost,gross:w*p.rate,gain:w*p.rate-cost-immediate,hi,lo};
 }).filter((p):p is NonNullable<typeof p>=>p!==null):[];
 const best=rows.reduce<typeof rows[number]|null>((b,p)=>!b||p.gain>b.gain+0.000001||(Math.abs(p.gain-b.gain)<0.000001&&p.w<b.w)?p:b,null);
 const field=(key:keyof typeof initial,label:string)=><label key={key} className="block text-sm font-medium">{label}<input className={inputClass} type="number" step="any" min={0} value={v[key]} onChange={e=>setV(old=>({...old,[key]:e.target.value}))}/></label>;
 return <main className="mx-auto max-w-4xl space-y-4 px-3 py-4 pb-24">
 <Link href="/lab" prefetch={false} className="inline-flex min-h-11 items-center font-bold underline">← Retour au Lab</Link>
 <header className="rounded-2xl bg-blue-800 p-4 text-white"><p className="text-xs font-bold">LAB · SIMULATION MANUELLE</p><h1 className="text-2xl font-black">Stratégie de vente des veaux</h1><p>Quel palier de poids est le plus intéressant ?</p></header>
 <section className="space-y-3 rounded-xl border p-4"><h2 className="text-lg font-bold">1. Mon offre aujourd’hui</h2><div className="grid grid-cols-2 gap-3">{field("poids","Poids actuel (kg)")}{field("prix","Prix proposé (€/kg)")}</div>
 <details className="rounded-lg border p-3"><summary className="cursor-pointer font-bold">Paramètres d’élevage</summary><p className="text-sm">{v.gmq} kg/j · {v.cout} €/jour · {v.nombre} veaux</p><div className="grid grid-cols-2 gap-3">{field("gmq","Croissance (kg/j)")}{field("cout","Coût supplémentaire (€/j)")}{field("nombre","Nombre de veaux")}</div></details></section>
 <section className="space-y-3 rounded-xl border p-4"><h2 className="text-lg font-bold">2. Les tarifs par palier</h2><p className="text-sm">Tarifs fictifs à remplacer par les offres du marchand. Chaque tarif s’applique au poids entier du veau, jusqu’au palier suivant.</p>
 {paliers.map(p=><div key={p.id} className="flex items-end gap-2"><label className="min-w-0 flex-1 text-sm">À partir de (kg)<input className={inputClass} type="number" min={0} step="1" value={p.min} onChange={e=>setPaliers(old=>old.map(x=>x.id===p.id?{...x,min:e.target.value}:x))}/></label><label className="min-w-0 flex-1 text-sm">Prix (€/kg)<input className={inputClass} type="number" min={0} step="0.01" value={p.prix} onChange={e=>setPaliers(old=>old.map(x=>x.id===p.id?{...x,prix:e.target.value}:x))}/></label><button aria-label="Supprimer le palier" className="min-h-11 rounded-lg border px-3" onClick={()=>setPaliers(old=>old.filter(x=>x.id!==p.id))}>×</button></div>)}
 <button className="rounded-lg border px-3 py-2 font-bold" onClick={()=>{setPaliers(old=>[...old,{id:nextId,min:String(Math.max(0,...old.map(p=>Number(p.min)||0))+50),prix:""}]);setNextId(n=>n+1)}}>+ Ajouter un palier</button>
 <div>{field("max","Poids maximum à envisager (kg)")}</div><button className="text-sm underline" onClick={()=>{setV(initial);setPaliers(tiers);setNextId(6)}}>Réinitialiser les exemples</button></section>
 {!valid?<p role="alert" className="rounded-xl border p-4">Vérifie les champs : paliers distincts en kg entiers, prix et coûts positifs ou nuls, croissance positive, nombre entier et poids maximum suffisant.</p>:<section aria-live="polite" className="space-y-3 rounded-xl border p-4"><h2 className="text-lg font-bold">3. Quand vendre ?</h2><p>Vente aujourd’hui : <strong>{euro(immediate)} / veau</strong></p>
 {best&&best.gain>=.005?<div className="rounded-lg bg-green-50 p-4 text-green-900"><p className="font-bold">Meilleur poids simulé : {best.w} kg à {euro(best.rate)}/kg</p><p className="text-2xl font-black">{signed(best.gain)} / veau</p><p>{signed(best.gain*nombre)} pour le lot · {num(best.days)} jours supplémentaires</p></div>:<div className="rounded-lg bg-amber-50 p-4 text-amber-900 font-bold">{best?"Vendre maintenant : aucun palier n’apporte un gain significatif.":"Aucun palier accessible dans la limite de poids choisie."}</div>}
 {rows.map(p=><div key={p.id} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{p.lo}–{p.hi} kg · {euro(p.rate)}/kg</strong><strong className={p.gain>=0?"text-green-700":"text-red-700"}>{signed(p.gain)} / veau</strong></div><p className="text-sm">Meilleur poids du palier : {p.w} kg · {num(p.days)} jours de plus</p><details className="mt-2 text-sm"><summary className="cursor-pointer">Détail du calcul</summary><p>Vente brute : {euro(p.gross)} · Coût supplémentaire : {euro(p.cost)}</p><p>Vente nette : {euro(p.gross-p.cost)} · Prix minimum : {euro(Math.ceil(((immediate+p.cost)/p.w-1e-10)*100)/100)}/kg</p></details></div>)}
 <p className="text-xs">Calcul par kg entier, à croissance et coût constants, dans la limite du poids maximum choisi. Les tarifs ne sont pas des prévisions. Hors autres charges, risques et valeur des places libérées.</p></section>}
 <p className="text-xs">Aucune donnée animale lue ou enregistrée.</p></main>
}
