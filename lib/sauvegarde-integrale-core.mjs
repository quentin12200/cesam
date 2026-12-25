

import crypto from 'node:crypto';
import zlib from 'node:zlib';
const id=s=>'"'+String(s).replace(/"/g,'""')+'"';
const lit=s=>"'"+String(s).replace(/'/g,"''")+"'";
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const exportExpr=n=>{const c=id(n);return `CASE typeof(${c}) WHEN 'null' THEN 'NULL' WHEN 'text' THEN 'CAST(X'''||hex(${c})||''' AS TEXT)' WHEN 'blob' THEN 'X'''||hex(${c})||'''' ELSE quote(${c}) END AS ${id(n)}`;};
const schemaQuery="SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name";
async function capture(read){
  const schema=await read(schemaQuery);
  if(schema.some(o=>o.type==='table'&&/^CREATE\s+VIRTUAL\s+TABLE/i.test(o.sql)))throw Error('Table virtuelle : sauvegarde non prise en charge.');
  const tables=[];
  for(const t of schema.filter(x=>x.type==='table')){
    const cols=(await read('PRAGMA table_xinfo('+lit(t.name)+')')).filter(c=>Number(c.hidden)===0).map(c=>c.name);
    if(!cols.length)throw Error('Table sans colonnes exportables: '+t.name);
    const rows=(await read('SELECT '+cols.map(exportExpr).join(',')+' FROM '+id(t.name))).map(r=>cols.map(c=>r[c]));
    const count=Number((await read('SELECT COUNT(*) AS n FROM '+id(t.name)))[0].n);
    if(rows.length!==count||rows.some(r=>r.some(v=>typeof v!=='string')))throw Error('Export incomplet: '+t.name);
    tables.push({name:t.name,cols,rows,sha256:hash(JSON.stringify(rows.map(r=>JSON.stringify(r)).sort()))});
  }
  let sequences=[];
  if((await read("SELECT name FROM sqlite_schema WHERE name='sqlite_sequence'")).length){
    sequences=await read("SELECT name, CAST(seq AS TEXT) AS seq FROM sqlite_sequence ORDER BY name");
  }
  return {version:1,date:new Date().toISOString(),schema,tables,sequences};
}

/** Inventory from the same DB transaction. A URL outside the configured bucket is never fetched.
 * Retain explicit page order, single-field legacy references and event photos. */
function references(snapshotRows, expectedBucket){
  const refs=[];
  const fields=[['Ordonnance','photoUrl','photoUrls'],['ExtractionOrdonnance','documentUrl','documentUrls'],['EvenementSanitaire','photos',null]];
  for(const [table,one,many] of fields)for(const r of snapshotRows[table]||[]){
    let list=many ? r[many]||[] : [];
    if(typeof list==='string'){try{list=JSON.parse(list);}catch{refs.push({table,id:r.id,index:null,role:'pages',error:'liste illisible'});list=[];}}
    if(!Array.isArray(list)){refs.push({table,id:r.id,index:null,role:'pages',error:'liste invalide'});list=[];}
    const pages=list.length?list:r[one]?[r[one]]:[];
    const complete=pages.map((url,i)=>({url,i,role:'page'}));
    if(r[one]&&!pages.includes(r[one]))complete.push({url:r[one],i:null,role:'reference-simple'});
    for(const {url,i,role} of complete){
      const base={table,id:r.id,index:i,role};
      try{
        if(typeof url!=='string')throw Error('référence invalide');
        if(url.startsWith('data:')){refs.push({...base,inline:true});continue;}
        let bucket,key;
        if(url.startsWith('/api/documents/ordonnances?')){
          const u=new URL(url,'https://cesam.invalid');
          key=u.searchParams.get('path');
          if(u.pathname!=='/api/documents/ordonnances'||u.searchParams.getAll('path').length!==1||!key?.startsWith('ordonnances/extractions/')||key.includes('..')||key.includes('\\')||key.includes('\u0000'))throw Error('référence interne non autorisée');
          bucket=expectedBucket;
        }
        else if(url.startsWith('gs://')){const u=new URL(url);bucket=u.host;key=decodeURIComponent(u.pathname.slice(1));}
        else {const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='firebasestorage.googleapis.com')throw Error('hors stockage autorisé');const m=u.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);if(!m)throw Error('référence inconnue');bucket=decodeURIComponent(m[1]);key=decodeURIComponent(m[2]);}
        if(!expectedBucket||bucket!==expectedBucket||!key)throw Error('bucket non autorisé');
        refs.push({...base,bucket,key});
      }catch{refs.push({...base,error:'référence non récupérable'});}
    }
  }
  return refs;
}
async function collectDocuments(refs,readObject,maxBytes=32*1024*1024){
 const objects=[];const failures=[];const unique=new Map();
 for(const r of refs){if(r.error){failures.push({table:r.table,id:r.id,index:r.index,reason:r.error});continue;}if(r.inline)continue;const list=unique.get(r.key)||[];list.push(r);unique.set(r.key,list);}
 let bytes=0;
 for(const [key,related] of unique){
  try{
   const obj=await readObject(key,Math.max(0,maxBytes-bytes));
   if(!obj||!Buffer.isBuffer(obj.data)||!obj.generation||obj.data.length>maxBytes-bytes)throw new Error('inaccessible ou limite');
   const digest=hash(obj.data);
   bytes+=obj.data.length;objects.push({key,generation:String(obj.generation),contentType:obj.contentType??null,size:obj.data.length,sha256:digest,data:obj.data.toString('base64')});
  }catch{for(const r of related)failures.push({table:r.table,id:r.id,index:r.index,reason:'pièce non récupérée'});}
 }
 return {refs,objects,failures,bytes,complete:failures.length===0};
}
function encryptArchive(payload,publicKey){
  const compressed=zlib.gzipSync(Buffer.from(JSON.stringify(payload),'utf8'));
  const aes=crypto.randomBytes(32),nonce=crypto.randomBytes(12);
  const wrapped=crypto.publicEncrypt({key:publicKey,oaepHash:'sha256',padding:crypto.constants.RSA_PKCS1_OAEP_PADDING},aes);
  const cipher=crypto.createCipheriv('aes-256-gcm',aes,nonce);cipher.setAAD(Buffer.from('CESAM-BACKUP-v1'));
  const bytes=Buffer.concat([cipher.update(compressed),cipher.final()]);
  return {format:'CESAM-BACKUP-v1',wrapped:wrapped.toString('base64'),nonce:nonce.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:bytes.toString('base64')};
}
function decryptArchive(archive,privateKey){
  if(archive.format!=='CESAM-BACKUP-v1')throw Error('Format inconnu.');
  const key=crypto.privateDecrypt({key:privateKey,oaepHash:'sha256',padding:crypto.constants.RSA_PKCS1_OAEP_PADDING},Buffer.from(archive.wrapped,'base64'));
  const d=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(archive.nonce,'base64'));d.setAAD(Buffer.from('CESAM-BACKUP-v1'));d.setAuthTag(Buffer.from(archive.tag,'base64'));
  return JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(Buffer.from(archive.data,'base64')),d.final()])));
}
export {capture,references,collectDocuments,encryptArchive,decryptArchive,hash};



/** SQLite and libSQL can render the same IEEE-754 value with different decimal
 * spellings. Keep raw archive hash verification, and only normalize REAL SQL
 * literals for the cross-engine post-restore equality check. Integer, text,
 * blob and NULL stay exact. */
function logicalTableFingerprint(t){
 const normalize=value=>{
   if(typeof value==='string'&&/[.eE]/.test(value)&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)){
     const n=Number(value);if(!Number.isFinite(n))return value;
     const b=Buffer.alloc(8);b.writeDoubleBE(n);return 'REAL:'+b.toString('hex');
   }
   return value;
 };
 return hash(JSON.stringify(t.rows.map(r=>JSON.stringify(r.map(normalize))).sort()));
}
export {logicalTableFingerprint};

// User chose database backup, not scans/photos. Preserve external references,
// but remove any legacy data URL content from the known document fields.
function databaseOnlySnapshot(snapshot){
 const fields={Ordonnance:["photoUrl","photoUrls"],ExtractionOrdonnance:["documentUrl","documentUrls"],EvenementSanitaire:["photos"]};
 let embeddedCopiesExcluded=0;
 const tables=snapshot.tables.map(t=>{
  const indices=(fields[t.name]??[]).map(name=>t.cols.indexOf(name)).filter(i=>i>=0);
  if(!indices.length)return t;
  let changed=false;
  const rows=t.rows.map(row=>{
   const next=[...row];
   for(const i of indices){
    const literal=row[i];const m=typeof literal==="string"&&literal.match(/^CAST\(X'([0-9A-Fa-f]*)' AS TEXT\)$/);
    if(!m)continue;
    const value=Buffer.from(m[1],"hex").toString("utf8");
    let clean=value;
    if(/^data:/i.test(value)){clean="";embeddedCopiesExcluded++;}
    else if(value.trim().startsWith("[")){try{const list=JSON.parse(value);if(Array.isArray(list)){const filtered=list.filter(v=>typeof v!=="string"||!/^data:/i.test(v));if(filtered.length!==list.length){embeddedCopiesExcluded+=list.length-filtered.length;clean=JSON.stringify(filtered);}}}catch{}}
    if(clean!==value){changed=true;next[i]="CAST(X'"+Buffer.from(clean,"utf8").toString("hex").toUpperCase()+"' AS TEXT)";}
   }
   return next;
  });
  return changed?{...t,rows,sha256:hash(JSON.stringify(rows.map(r=>JSON.stringify(r)).sort()))}:t;
 });
 return {snapshot:{...snapshot,tables},embeddedCopiesExcluded};
}
export {databaseOnlySnapshot};
