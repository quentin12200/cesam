"use client";

import { useState } from "react";
import Link from "next/link";

const defaults = { poids: "350", prix: "6", cible: "421", futur: "5.20", gmq: "1.5", cout: "2", nombre: "20" };
const fields = [
  ["poids", "Poids actuel (kg)"], ["prix", "Prix actuel (€/kg)"],
  ["cible", "Poids cible (kg)"], ["futur", "Prix futur (€/kg)"],
  ["gmq", "GMQ (kg/j)"], ["cout", "Coût supplémentaire (€/j)"],
  ["nombre", "Nombre de veaux"],
] as const;
const euro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const num = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export default function StrategieVentePage() {
  const [values, setValues] = useState(defaults);
  const { poids, prix, cible, futur, gmq, cout, nombre } = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, Number(v)])
  ) as Record<keyof typeof defaults, number>;
  const valid = Object.values(values).every(v => v.trim() !== "" && Number.isFinite(Number(v))) &&
    poids > 0 && cible >= poids && prix >= 0 && futur >= 0 && gmq > 0 && cout >= 0 &&
    Number.isInteger(nombre) && nombre > 0;
  const jours = valid ? (cible - poids) / gmq : 0;
  const frais = jours * cout;
  const immediat = poids * prix;
  const net = cible * futur - frais;
  const gain = net - immediat;
  const seuil = valid ? (immediat + frais) / cible : 0;
  const poidsSimules = valid ? Array.from(new Set([poids, cible, ...[375, 400, 450, 475, 500].filter(w => w >= poids)])).sort((a,b) => a-b) : [];
  const prixSimules = valid ? Array.from(new Set([Math.max(0, Math.round((futur - .2)*100)/100), futur, Math.round((futur + .2)*100)/100])) : [];
  const change = (key: keyof typeof defaults, value: string) => setValues(prev => ({ ...prev, [key]: value }));
  const decision = Math.abs(gain) < .005 ? "Équivalent" : gain > 0 ? "Poursuivre" : "Vendre maintenant";
  return (
    <main className="mx-auto max-w-4xl space-y-4 px-3 py-4 pb-24">
      <Link href="/lab" prefetch={false} className="inline-flex min-h-11 items-center font-bold underline">← Retour au Lab</Link>
      <header className="rounded-2xl bg-blue-800 p-4 text-white">
        <p className="text-xs font-bold">LAB · SIMULATION MANUELLE</p>
        <h1 className="mt-1 text-2xl font-black">Stratégie de vente des veaux</h1>
        <p className="mt-1 text-sm">Comparer une vente immédiate à une vente après engraissement, sans modifier le troupeau.</p>
      </header>
      <section className="space-y-4 rounded-xl border p-4">
        <h2 className="text-lg font-bold">1. Mon offre de vente aujourd’hui</h2>
        <div className="grid grid-cols-2 gap-3">
          {fields.slice(0,2).map(([key,label]) => <label key={key} className="block text-sm font-medium">{label}<input type="number" min={0} step="any" value={values[key]} onChange={e => change(key,e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border p-2"/></label>)}
        </div>
        <h2 className="text-lg font-bold">2. Si je garde mes veaux</h2>
        {([["cible","À quel poids pourrais-je les vendre ?",Math.max(1,poids || 1),Math.max(550,poids || 1,cible || 1),1,"kg"],["futur","À quel prix au kilo ?",0,Math.max(8,futur || 0),0.05,"€/kg"]] as const).map(([key,label,min,max,step,unit]) => <label key={key} className="block space-y-2 font-medium">
          <span className="block">{label}</span>
          <div className="flex items-center gap-3"><input type="range" min={min} max={max} step={step} value={Number(values[key]) || min} onChange={e=>change(key,e.target.value)} className="min-w-0 flex-1 accent-blue-700"/><input aria-label={label} type="number" min={min} step="any" value={values[key]} onChange={e=>change(key,e.target.value)} className="w-24 rounded-lg border p-2"/><span className="text-sm">{unit}</span></div>
        </label>)}
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-bold">Mes paramètres d’élevage</summary>
          <p className="mt-2 text-sm">Croissance : {values.gmq} kg/j · Coût : {values.cout} €/j · {values.nombre} veaux</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fields.slice(4).map(([key,label]) => <label key={key} className="block text-sm font-medium">{label}<input type="number" min={0} step={key==="nombre"?"1":"any"} value={values[key]} onChange={e=>change(key,e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border p-2"/></label>)}
          </div>
        </details>
        <button type="button" className="min-h-11 rounded-lg border px-3 text-sm font-bold" onClick={()=>setValues(defaults)}>Réinitialiser</button>
      </section>
      {!valid ? <p role="alert" className="rounded-xl border border-red-300 p-4">Vérifie les valeurs : poids cible au moins égal au poids actuel, GMQ positif, effectif entier positif et prix/coûts non négatifs.</p> : <>
        <section aria-live="polite" className="space-y-2 rounded-xl border p-4">
          <h2 className="font-bold">3. Est-ce que ça vaut le coup ?</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border p-3"><p className="text-sm">Vente immédiate</p><p className="text-xl font-black">{euro(immediat)}</p></div>
            <div className="rounded-lg border p-3"><p className="text-sm">Vente plus tard (coût déduit)</p><p className="text-xl font-black">{euro(net)}</p></div>
          </div>
          <p className={"rounded-lg p-3 font-bold " + (gain > .005 ? "bg-green-50 text-green-900" : gain < -.005 ? "bg-amber-50 text-amber-900" : "bg-gray-100 text-gray-800")}>{decision} · {gain > 0 ? "+" : ""}{euro(gain)} / veau · {euro(gain * nombre)} / lot</p>
          <div className="space-y-1 rounded-lg border p-3 text-sm"><p>Vente plus tard : {euro(cible * futur)} / veau</p><p>Argent supplémentaire encaissé : {euro(cible * futur - immediat)}</p><p>Coût pour {num(jours)} jours de plus : −{euro(frais)}</p><p className="font-bold">Gain ou perte en gardant le veau : {euro(gain)}</p></div>
          <p>Prix minimum à négocier pour ne pas perdre d’argent : <strong>{euro(Math.ceil((seuil - 1e-10) * 100) / 100)}/kg</strong></p>
          <p className="text-sm">Marge différentielle uniquement, hors autres coûts, aléas et valeur des places libérées.</p>
        </section>
        <details className="space-y-2 rounded-xl border p-4">
          <summary className="cursor-pointer font-bold">Analyse approfondie · Scénarios de vente</summary>
          <p className="text-sm">Écart par veau par rapport à la vente immédiate. Les prix futurs sont des hypothèses, pas des prévisions.</p>
          <div className="overflow-x-auto"><table className="w-full border-collapse text-sm">
            <thead><tr className="border-b text-left"><th scope="col" className="p-2">Poids</th><th scope="col" className="p-2">Jours</th><th scope="col" className="p-2">Coût</th>{prixSimules.map(p => <th key={p} scope="col" className="whitespace-nowrap p-2">{euro(p)}/kg</th>)}</tr></thead>
            <tbody>{poidsSimules.map(w => {
              const d = (w-poids)/gmq;
              return <tr key={w} className="border-b"><th scope="row" className="p-2 text-left">{num(w)} kg</th><td className="p-2">{num(d)}</td><td className="p-2">{euro(d*cout)}</td>{prixSimules.map(p => {const diff = w*p-d*cout-immediat;return <td key={p} className={"whitespace-nowrap p-2 font-semibold "+(diff>=0?"text-green-700":"text-red-700")}>{diff>0?"+":""}{euro(diff)}</td>})}</tr>;
            })}</tbody>
          </table></div>
        </details>
      </>}
      <p className="text-xs">Aucune donnée animale lue ou enregistrée. Calculs locaux, à partir de valeurs saisies ou d’exemples.</p>
    </main>
  );
}
