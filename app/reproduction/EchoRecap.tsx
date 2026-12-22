"use client";

import { useEffect, useRef, useState } from "react";
import { matchesEchoAnimal } from "@/lib/echo-history";

type RecapRow = {id:string;animalId:string;saillieId:string|null;number:string;name:string|null;result:string;days:number|null;date:string|null;bull:string|null;bullId:string|null;observation:string|null;actions:string};
type Taureau = { id: string; nopere: string | null; nupere: string };
export default function EchoRecap({bulls, initialDay, standalone = false, highlightQuery = "", highlightNumber, onSaved}:{bulls:Taureau[]; initialDay?:string; standalone?:boolean; highlightQuery?:string; highlightNumber?:string; onSaved?:()=>void}) {
 const [day,setDay]=useState(()=>initialDay ?? new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris"}).format(new Date()));
 const [open,setOpen]=useState(false),[rows,setRows]=useState<RecapRow[]>([]),[status,setStatus]=useState(standalone?"Chargement…":""),[notice,setNotice]=useState("");
 const [sort,setSort]=useState<keyof RecapRow>("number"),[descending,setDescending]=useState(false);
 const [edit,setEdit]=useState<RecapRow|null>(null),[saving,setSaving]=useState(false);
 const [durationUnit,setDurationUnit]=useState<"jours"|"mois">("jours");
 const [durationValue,setDurationValue]=useState("");
 const requestId=useRef(0);
 useEffect(()=>{if(standalone && initialDay)void load(initialDay);},[standalone,initialDay]);
 useEffect(()=>{const refresh=()=>{if(open&&!edit&&!saving)void load(day);};window.addEventListener("cesam-echo-saved",refresh);return()=>window.removeEventListener("cesam-echo-saved",refresh);},[open,day,edit,saving]);
 async function load(date:string) {
  if(!date)return; const token=++requestId.current;setDay(date);setOpen(true);setStatus("Chargement…");setRows([]);
  try {const response=await fetch("/api/echographies?date="+encodeURIComponent(date),{cache:"no-store"});if(!response.ok)throw Error();const result=await response.json();if(token===requestId.current){setRows(result);setStatus("");}}
  catch {if(token===requestId.current)setStatus("Impossible de charger la liste. Réessayez.");}
 }
 const columns:[keyof RecapRow,string][]=[["number","Numéro"],["name","Nom"],["date","Date"],["result","Résultat"],["days","Durée (j)"],["bull","Taureau"],["observation","Observations"],["actions","Actions programmées"]];
 const sorted=[...rows].sort((a,b)=>String(a[sort]??"").localeCompare(String(b[sort]??""),"fr",{numeric:true})*(descending?-1:1));
 const highlighted = (row: RecapRow) => highlightNumber ? row.number === highlightNumber : !!highlightQuery.trim() && matchesEchoAnimal(row, highlightQuery);
 const displayRows = highlightQuery.trim() ? [...sorted].sort((a,b)=>Number(highlighted(b))-Number(highlighted(a))) : sorted;
 const display=(r:RecapRow,k:keyof RecapRow)=>k==="date"?r.date?.slice(0,10)||"—":k==="result"?r.result==="PLEINE"?"Pleine":"Vide":String(r[k]??"—");
 const totals="Total : "+rows.length+" · Pleines : "+rows.filter(r=>r.result==="PLEINE").length+" · Vides : "+rows.filter(r=>r.result==="VIDE").length;
 const summary=["Échographies du "+day,totals,columns.map(c=>c[1]).join(" | "),...sorted.map(r=>columns.map(c=>display(r,c[0])).join(" | "))].join("\n");
 function beginEdit(row:RecapRow){
  setEdit({...row});setDurationUnit("jours");setDurationValue(row.days===null?"":String(row.days));setNotice("");
 }
 async function save(){
  if(!edit||saving)return;
  const days=durationUnit==="mois"?Math.round(Number(durationValue.replace(",","."))*30):Number(durationValue.replace(",","."));
  if(edit.result==="PLEINE"&&(!Number.isInteger(days)||days<1||days>285)){setNotice("Durée de gestation invalide.");return;}
  setSaving(true);setNotice("");
  try {const response=await fetch("/api/echographies",{method:edit.saillieId?"POST":"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:edit.id,animalId:edit.animalId,saillieId:edit.saillieId,date:day,resultat:edit.result,joursGestation:edit.result==="PLEINE"?days:null,remarque:edit.observation,updateTaureau:true,taureauId:edit.bullId})});if(!response.ok)throw Error();setEdit(null);await load(day);onSaved?.();}
  catch{setNotice("Correction non confirmée. Vérifiez avant de réessayer.");}finally{setSaving(false);}
 }
 return <div className="w-full min-w-0">
 {!standalone&&<button type="button" className="min-h-11 rounded-xl bg-white border px-3 font-bold" onClick={()=>void load(day)}>Échographies réalisées</button>}
 {(open||standalone)&&<section className="mt-2 rounded-xl bg-white p-3 border">
 <div className="flex flex-wrap gap-2 items-center"><h3 className="font-bold">Compte rendu des échographies{standalone && <span className="ml-1 text-slate-600"> du {new Intl.DateTimeFormat("fr-FR", {dateStyle:"full", timeZone:"UTC"}).format(new Date(day+"T00:00:00Z"))}</span>}</h3>{!standalone&&<input aria-label="Date des échographies" type="date" value={day} disabled={saving} onChange={e=>{setEdit(null);void load(e.target.value);}}/>}<button onClick={()=>void load(day)} disabled={saving}>Actualiser</button>{!standalone&&<button disabled={saving} onClick={()=>{setOpen(false);setEdit(null);}}>Fermer</button>}</div>
 {notice&&<p role="status">{notice}</p>}
 {status?<p role="status">{status}</p>:<><p>{totals}</p>{!rows.length&&<p className="text-sm text-slate-500">Aucun résultat enregistré à cette date.</p>}{highlightNumber&&!rows.some(highlighted)&&<p role="status" className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Aucun résultat conservé pour le numéro {highlightNumber} à cette date.</p>}
 <div className="flex gap-2 flex-wrap"><button className="min-h-11 border rounded px-3" onClick={()=>{const w=window.open("","_blank");if(!w){setNotice("Autorisez les fenêtres pour imprimer.");return;}const h=w.document.createElement("h2");h.textContent="Échographies du "+day;w.document.body.append(h);const p=w.document.createElement("p");p.textContent=totals;w.document.body.append(p);const t=w.document.createElement("table");t.style.cssText="border-collapse:collapse;width:100%;font:12px sans-serif";for(const values of [columns.map(c=>c[1]),...sorted.map(r=>columns.map(c=>display(r,c[0])))]){const tr=t.insertRow();for(const v of values){const td=tr.insertCell();td.textContent=v;td.style.cssText="border:1px solid #999;padding:5px";}}w.document.body.append(t);w.print();}}>Imprimer</button><button className="min-h-11 border rounded px-3" onClick={async()=>{try{if(navigator.share)await navigator.share({text:summary});else{await navigator.clipboard.writeText(summary);setNotice("Compte rendu copié.");}}catch{setNotice("Partage non effectué.");}}}>Partager / copier (WhatsApp)</button></div>
 {standalone&&<div className="mt-3 space-y-2 sm:hidden">{displayRows.map(row=><article key={row.id} className={`rounded-xl border p-3 ${highlighted(row)?"border-emerald-400 bg-emerald-50":"border-slate-200"}`}>
  <div className="flex items-start justify-between gap-2">
    <div className="min-w-0">
      <p className="font-bold text-slate-950">{row.number}{row.name&&<span className="ml-1 font-medium text-slate-600">{row.name}</span>}</p>
      {!row.saillieId&&<span className="text-xs text-slate-500">Sans saillie</span>}
    </div>
    <div className="shrink-0 text-right">
      <span className={`inline-block rounded-full px-2 py-1 text-xs font-bold ${row.result==="PLEINE"?"bg-emerald-100 text-emerald-900":"bg-rose-100 text-rose-800"}`}>{display(row,"result")}</span>
      {row.days!==null&&<p className="mt-1 text-xs font-semibold text-slate-600">{row.days} j</p>}
    </div>
  </div>
  {(row.bull||row.observation||row.actions)&&<div className="mt-2 space-y-1 text-xs text-slate-600">
    {row.bull&&<p><span className="font-semibold">Taureau :</span> {row.bull}</p>}
    {row.observation&&<p><span className="font-semibold">Observation :</span> {row.observation}</p>}
    {row.actions&&<p><span className="font-semibold">Actions :</span> {row.actions}</p>}
  </div>}
  <button type="button" disabled={saving} className="mt-1 min-h-11 text-sm font-semibold text-emerald-800 underline" onClick={()=>beginEdit(row)}>Modifier</button>
 </article>)}</div>}
 <div className={standalone?"hidden overflow-x-auto sm:block":"overflow-x-auto"}><table className="w-full text-sm"><thead><tr>{columns.map(([k,label])=><th key={k} aria-sort={sort===k?(descending?"descending":"ascending"):"none"}><button className="min-h-11 px-2" onClick={()=>{setDescending(sort===k?!descending:false);setSort(k);}}>{label}{sort===k?(descending?" ↓":" ↑"):""}</button></th>)}<th>Correction</th></tr></thead><tbody>{displayRows.map(r=><tr key={r.id} className={`border-t ${highlighted(r)?"bg-emerald-50":""}`}>{columns.map(([k])=><td className="p-2" key={k}>{display(r,k)}</td>)}<td><button disabled={saving} className="min-h-11 underline" onClick={()=>beginEdit(r)}>Modifier</button>{!r.saillieId&&<span className="block text-xs">Sans saillie</span>}</td></tr>)}</tbody></table></div>
 {edit&&<div className="border rounded p-3 mt-2 space-y-2"><h4>Modifier {edit.number}</h4><label>Résultat <select disabled={saving} value={edit.result} onChange={e=>setEdit({...edit,result:e.target.value})}><option value="PLEINE">Pleine</option><option value="VIDE">Vide</option></select></label>{edit.result==="PLEINE"&&<div><label>Durée de gestation <input inputMode="decimal" value={durationValue} onChange={e=>setDurationValue(e.target.value)}/></label><select aria-label="Unité de gestation" value={durationUnit} onChange={e=>{const unit=e.target.value as "jours"|"mois";const n=Number(durationValue.replace(",","."));if(durationValue.trim()&&Number.isFinite(n))setDurationValue(String(unit==="mois"?Math.round(n/30*100)/100:Math.round(n*30)));setDurationUnit(unit);}}><option value="jours">Jours</option><option value="mois">Mois (30 jours environ)</option></select></div>}<label className="block">Taureau <select disabled={saving||edit.result!=="PLEINE"} value={edit.bullId??""} onChange={e=>setEdit({...edit,bullId:e.target.value||null})}><option value="">Non renseigné</option>{[...bulls].sort((a,b)=>Number(!a.nopere)-Number(!b.nopere)||(a.nopere||a.nupere).localeCompare(b.nopere||b.nupere)).map(b=><option key={b.id} value={b.id}>{b.nopere||b.nupere}</option>)}</select></label><label className="block">Observations <textarea className="block border w-full" value={edit.observation??""} onChange={e=>setEdit({...edit,observation:e.target.value})}/></label><button disabled={saving} className="border rounded p-2" onClick={()=>void save()}>Enregistrer la correction</button> <button disabled={saving} onClick={()=>setEdit(null)}>Annuler</button></div>}
 </>}
 </section>}
 </div>;
}
