import "server-only";
import {prisma} from "@/lib/prisma";
import {capture,references,databaseOnlySnapshot} from "@/lib/sauvegarde-integrale-core.mjs";
const required=["Animal","Velage","VeauVelage","Traitement","Vaccination","ActionLog","Sortie","VenteHistorique","Ordonnance","ExtractionOrdonnance","EvenementSanitaire"];
export async function collecterSauvegardeIntegrale(){
 // Read one consistent snapshot; no external storage access, no changes to source.
 const {snapshot,documentRows}=await prisma.$transaction(async tx=>{
  const snapshot=await capture((sql:string)=>tx.$queryRawUnsafe<Record<string,unknown>[]>(sql));
  if(!required.every(n=>snapshot.tables.some((x:{name:string})=>x.name===n))) throw new Error("Schéma incomplet");
  const documentRows={
   Ordonnance:await tx.$queryRawUnsafe<Record<string,unknown>[]>('SELECT id, photoUrl, photoUrls FROM "Ordonnance"'),
   ExtractionOrdonnance:await tx.$queryRawUnsafe<Record<string,unknown>[]>('SELECT id, documentUrl, documentUrls FROM "ExtractionOrdonnance"'),
   EvenementSanitaire:await tx.$queryRawUnsafe<Record<string,unknown>[]>('SELECT id, photos FROM "EvenementSanitaire"'),
  };
  return {snapshot,documentRows};
 },{timeout:35000});
 const excludedReferences=references(documentRows,process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET??"").length;
 const data=databaseOnlySnapshot(snapshot);
 return {format:"CESAM-INTEGRAL-v1",scope:"database-only",snapshot:data.snapshot,documents:{refs:[],objects:[],failures:[],bytes:0,complete:true,excluded:true,referenceCount:excludedReferences,embeddedCopiesExcluded:data.embeddedCopiesExcluded},complete:true};
}
