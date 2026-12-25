import { createPublicKey } from "node:crypto";
import { getAuthorizedEmail } from "@/lib/cesam-auth";
import { collecterSauvegardeIntegrale } from "@/lib/sauvegarde-integrale";
import { encryptArchive } from "@/lib/sauvegarde-integrale-core.mjs";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const erreur=(message:string,status:number)=>Response.json({error:message},{status,headers});
export async function POST(request:Request){
 const email=await getAuthorizedEmail(request.headers.get("cookie"));
 if(!email)return erreur("Connexion requise",401);
 if(email!=="gaec.cesam@gmail.com")return erreur("Sauvegarde réservée au compte du GAEC.",403);
 if(request.headers.get("origin")!==new URL(request.url).origin)return erreur("Origine non autorisée",403);
 if(!request.headers.get("content-type")?.startsWith("application/json")||Number(request.headers.get("content-length")??0)>4096)return erreur("Requête invalide",400);
 let key;
 try{
  const raw=await request.text();if(raw.length>4096)throw Error();
  const body=JSON.parse(raw);
  if(typeof body.publicKey!=="string"||body.publicKey.length>1800||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.publicKey))throw Error();
  key=createPublicKey({key:Buffer.from(body.publicKey,"base64"),format:"der",type:"spki"});
  const bits=key.asymmetricKeyDetails?.modulusLength??0;
  if(key.asymmetricKeyType!=="rsa"||bits<3072||bits>4096)throw Error();
 }catch{return erreur("Clé de sauvegarde invalide.",400);}
 try{
  const payload=await collecterSauvegardeIntegrale();
  const archive=encryptArchive(payload,key);
  const json=JSON.stringify({date:payload.snapshot.date,scope:payload.scope,complete:payload.complete,tables:payload.snapshot.tables.length,documents:0,missing:0,excludedReferences:payload.documents.referenceCount,archive});
  // Streaming avoids the non-streamed response limit; only encrypted content is returned.
  const encoder=new TextEncoder(),chunk=64*1024;let cursor=0;
  const stream=new ReadableStream<Uint8Array>({pull(controller){if(cursor>=json.length){controller.close();return;}controller.enqueue(encoder.encode(json.slice(cursor,cursor+chunk)));cursor+=chunk;}});
  return new Response(stream,{headers:{...headers,"Content-Type":"application/json; charset=utf-8"}});
 }catch{return erreur("Sauvegarde indisponible : aucune donnée de CESAM n’a été modifiée.",503);}
}
