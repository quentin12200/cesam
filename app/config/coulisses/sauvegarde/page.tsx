"use client";
import {useState} from "react";
import Link from "next/link";
import {ArrowLeft,ShieldCheck,Download} from "lucide-react";
const b64=(buffer:ArrayBuffer|Uint8Array)=>{const a=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);let s="";for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode(...a.subarray(i,i+0x8000));return btoa(s);};
type BackupResponse={date:string;scope:string;complete:boolean;tables:number;documents:number;missing:number;excludedReferences:number;archive:unknown;error?:string};
export default function SauvegardePage(){
 const [password,setPassword]=useState(""),[confirmation,setConfirmation]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[result,setResult]=useState<BackupResponse|null>(null);
 async function backup(){
  if(password.length<12||password!==confirmation||busy)return;
  setBusy(true);setResult(null);setMessage("Préparation de la copie chiffrée…");
  try{
   const keys=await crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
   const publicKey=await crypto.subtle.exportKey("spki",keys.publicKey),privateKey=await crypto.subtle.exportKey("pkcs8",keys.privateKey);
   const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
   const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
   const passwordKey=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:600000},material,{name:"AES-GCM",length:256},false,["encrypt"]);
   const wrapped=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode("CESAM-recovery-v1")},passwordKey,privateKey);
   new Uint8Array(privateKey).fill(0);
   setMessage("Copie des données de CESAM…");
   const reply=await fetch("/api/sauvegarde-integrale",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({publicKey:b64(publicKey)}),cache:"no-store"});
   const data=await reply.json() as BackupResponse;
   if(!reply.ok||!data.archive||typeof data.complete!=="boolean"||data.scope!=="database-only")throw Error(data.error??"Sauvegarde interrompue.");
   const file={format:"CESAM-SECOURS-v1",date:data.date,scope:data.scope,complete:data.complete,summary:{tables:data.tables,documents:data.documents,missing:data.missing,excludedReferences:data.excludedReferences},recovery:{algorithm:"PBKDF2-SHA256-AES-256-GCM",iterations:600000,salt:b64(salt),iv:b64(iv),wrapped:b64(wrapped)},archive:data.archive};
   const url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:"application/json"}));
   const link=document.createElement("a");link.href=url;link.download=`CESAM-sauvegarde-donnees-${data.date.slice(0,19).replace(/:/g,"-")}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   setResult(data);setMessage("Fichier chiffré créé. Vérifiez le téléchargement et conservez-le dans votre dossier privé de sauvegarde. N’oubliez pas le mot de passe.");
  }catch(e){setMessage(e instanceof Error?e.message:"Sauvegarde interrompue.");}
  finally{setPassword("");setConfirmation("");setBusy(false);}
 }
 return <main className="mx-auto max-w-xl space-y-4 p-4 pb-24">
  <Link href="/config/coulisses" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald-900"><ArrowLeft size={18}/>Coulisses</Link>
  <div className="rounded-2xl border bg-white p-4"><h1 className="flex items-center gap-2 text-xl font-black text-emerald-950"><ShieldCheck/>Sauvegarde de CESAM</h1><p className="mt-2 text-sm text-slate-600">Créer une copie chiffrée des données de CESAM : animaux, vêlages, traitements, ordonnances enregistrées et ventes. Les photos et scans ne sont pas copiés. Le téléchargement est manuel pour l’instant et ne modifie pas le troupeau.</p><p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Choisissez une phrase secrète unique d’au moins 12 caractères et gardez-la dans votre gestionnaire de mots de passe. Sans cette phrase, le fichier ne peut pas être restauré. Elle ne quitte pas cet appareil.</p>
   <label className="mt-4 block text-sm font-semibold">Phrase secrète<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border p-3" disabled={busy}/></label>
   <label className="mt-2 block text-sm font-semibold">Confirmer la phrase<input type="password" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border p-3" disabled={busy}/></label>
   <button type="button" disabled={busy||password.length<12||password!==confirmation} onClick={backup} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-3 font-bold text-white disabled:opacity-50"><Download size={18}/>{busy?"Sauvegarde en cours…":"Télécharger une sauvegarde chiffrée"}</button>
   {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
   {result&&<div className={"mt-3 rounded-xl p-3 text-sm "+(result.complete?"bg-green-50 text-green-900":"bg-amber-100 text-amber-900")}><strong>{result.complete?"Données sauvegardées":"Sauvegarde des données incomplète"}</strong><p>{result.tables} tables · Photos et scans exclus volontairement</p><p className="mt-2">Une sauvegarde ne sera considérée vérifiée qu’après un test de restauration sur une base isolée.</p></div>}
  </div>
 </main>;
}
