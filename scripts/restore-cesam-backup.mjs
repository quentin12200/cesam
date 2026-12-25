import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {capture,decryptArchive,hash,logicalTableFingerprint} from "../lib/sauvegarde-integrale-core.mjs";
const id=s=>'"'+String(s).replace(/"/g,'""')+'"';
function restoreToMemory(snapshot){
  if(snapshot.version!==1)throw Error('Format non accepté.');
  const db=new DatabaseSync(':memory:',{enableForeignKeyConstraints:false});
  try {
    db.exec('BEGIN');
    for(const o of snapshot.schema.filter(x=>x.type==='table'))db.exec(o.sql);
    for(const t of snapshot.tables){
      const fingerprint=hash(JSON.stringify(t.rows.map(r=>JSON.stringify(r)).sort()));
      if(fingerprint!==t.sha256)throw Error('Empreinte invalide: '+t.name);
      for(const row of t.rows)db.exec('INSERT INTO '+id(t.name)+' ('+t.cols.map(id).join(',')+') VALUES ('+row.join(',')+');');
    }
    if(snapshot.sequences.length){db.exec('DELETE FROM sqlite_sequence');const stmt=db.prepare('INSERT INTO sqlite_sequence(name,seq) VALUES (?, CAST(? AS INTEGER))');for(const r of snapshot.sequences)stmt.run(r.name,r.seq);}
    for(const o of snapshot.schema.filter(x=>x.type!=='table'))db.exec(o.sql);
    db.exec('COMMIT');
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Intégrité SQLite invalide.');
    const violations=db.prepare('PRAGMA foreign_key_check').all();
    if(violations.length)throw Error('Clés étrangéres incohérentes : '+violations.length);
    return db;
  }catch(e){db.close();throw e;}
}


export function unlockBackup(file,password){
 if(file.format!=="CESAM-SECOURS-v1"||file.recovery?.algorithm!=="PBKDF2-SHA256-AES-256-GCM"||file.recovery.iterations!==600000)throw Error("Format de secours non reconnu.");
 const key=crypto.pbkdf2Sync(password,Buffer.from(file.recovery.salt,"base64"),600000,32,"sha256");
 const wrapped=Buffer.from(file.recovery.wrapped,"base64");
 const cipher=crypto.createDecipheriv("aes-256-gcm",key,Buffer.from(file.recovery.iv,"base64"));
 cipher.setAAD(Buffer.from("CESAM-recovery-v1"));cipher.setAuthTag(wrapped.subarray(-16));
 const pkcs8=Buffer.concat([cipher.update(wrapped.subarray(0,-16)),cipher.final()]);
 try{return decryptArchive(file.archive,crypto.createPrivateKey({key:pkcs8,format:"der",type:"pkcs8"}));}
 finally{pkcs8.fill(0);key.fill(0);}
}
export async function restoreIsolated(payload,output){
 if(payload.format!=="CESAM-INTEGRAL-v1")throw Error("Format interne inconnu.");
 if(fs.existsSync(output))throw Error("Choisir un nouveau dossier inexistant.");
 const db=restoreToMemory(payload.snapshot);
 try{
  const verified=await capture(sql=>Promise.resolve(db.prepare(sql).all()));
  if(JSON.stringify(verified.tables.map(t=>[t.name,t.cols,logicalTableFingerprint(t)]))!==JSON.stringify(payload.snapshot.tables.map(t=>[t.name,t.cols,logicalTableFingerprint(t)])))throw Error("Les données restaurées diffèrent.");
  for(const doc of payload.documents.objects){const bytes=Buffer.from(doc.data,"base64");if(bytes.length!==doc.size||hash(bytes)!==doc.sha256)throw Error("Pièce corrompue.");}
  // A new local directory only. Never connect to Turso, Firebase or a real CESAM environment.
  fs.mkdirSync(output,{recursive:false});
  db.exec("VACUUM INTO '"+path.join(path.resolve(output),"cesam-restore.sqlite").replace(/'/g,"''")+"'");
  const docDir=path.join(output,"pieces");fs.mkdirSync(docDir);
  const documents=payload.documents.objects.map(doc=>{const filename=hash(doc.key)+"."+({"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[doc.contentType]??"bin");fs.writeFileSync(path.join(docDir,filename),Buffer.from(doc.data,"base64"),{flag:"wx"});return {key:doc.key,generation:doc.generation,sha256:doc.sha256,filename};});
  const summary={date:payload.snapshot.date,scope:payload.scope??"integral",complete:payload.complete,documentsExcluded:payload.documents.excluded===true,tables:verified.tables.map(t=>({name:t.name,count:t.rows.length})),documents,refs:payload.documents.refs,missing:payload.documents.failures};
  fs.writeFileSync(path.join(output,"verification.json"),JSON.stringify(summary,null,2),{flag:"wx"});
  return {tables:summary.tables.length,documents:documents.length,missing:summary.missing.length,complete:summary.complete,scope:summary.scope,documentsExcluded:summary.documentsExcluded};
 }finally{db.close();}
}
