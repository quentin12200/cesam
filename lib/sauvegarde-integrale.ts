import "server-only";
import { prisma } from "@/lib/prisma";
import { getAdminStorageBucket } from "@/lib/firebase-admin";
import { capture,references,collectDocuments } from "@/lib/sauvegarde-integrale-core.mjs";

type ReferenceRow = { id: string; photoUrl?: string | null; photoUrls?: string | null; documentUrl?: string | null; documentUrls?: string | null; photos?: string | null };
const MAX_BYTES=32*1024*1024;
const required=["Animal","Velage","VeauVelage","Traitement","Vaccination","ActionLog","Sortie","VenteHistorique","Ordonnance","ExtractionOrdonnance","EvenementSanitaire"];
export async function collecterSauvegardeIntegrale(){
 const started=Date.now();
 // One consistent read transaction. No application write, no credentials exported.
 const {snapshot,documentRows}=await prisma.$transaction(async tx=>{
  const snapshot=await capture((sql:string)=>tx.$queryRawUnsafe<Record<string,unknown>[]>(sql));
  if(!required.every(n=>snapshot.tables.some((x:{name:string})=>x.name===n))) throw new Error("Schéma incomplet");
  const documentRows={
   Ordonnance:await tx.$queryRawUnsafe<ReferenceRow[]>('SELECT id, photoUrl, photoUrls FROM "Ordonnance"'),
   ExtractionOrdonnance:await tx.$queryRawUnsafe<ReferenceRow[]>('SELECT id, documentUrl, documentUrls FROM "ExtractionOrdonnance"'),
   EvenementSanitaire:await tx.$queryRawUnsafe<ReferenceRow[]>('SELECT id, photos FROM "EvenementSanitaire"'),
  };
  return {snapshot,documentRows};
 },{timeout:35000});
 const bucketName=process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET??"";
 const refs=references(documentRows,bucketName);
 // An unavailable bucket or expired deadline yields an explicitly partial backup; never a false success.
 const documents=await collectDocuments(refs,async(key:string,remaining:number)=>{
  if(remaining<=0||Date.now()-started>42000)throw new Error("Limite de sauvegarde");
  const bucket=getAdminStorageBucket();
  const file=bucket.file(key);
  const [meta]=await file.getMetadata();
  const size=Number(meta.size),generation=String(meta.generation??"");
  if(!Number.isSafeInteger(size)||size<0||size>remaining||!generation||!Number.isSafeInteger(Number(generation)))throw new Error("Objet trop volumineux ou non vérifiable");
  const [data]=await bucket.file(key,{generation:Number(generation)}).download({validation:"crc32c"});
  if(data.length!==size)throw new Error("Objet incomplet");
  return {data,generation,contentType:meta.contentType??null};
 },MAX_BYTES);
 return {format:"CESAM-INTEGRAL-v1",snapshot,documents,complete:documents.complete};
}
