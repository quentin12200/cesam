import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from 'node:sqlite';
import {generateKeyPairSync} from "node:crypto";
import {capture,references,collectDocuments,encryptArchive,decryptArchive,hash} from "./sauvegarde-integrale-core.mjs";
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

test("Capture SQLite, restauration isolée, liens historiques et octets exacts",async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE Animal(id INTEGER PRIMARY KEY AUTOINCREMENT, nut TEXT); CREATE TABLE Sortie(id INTEGER PRIMARY KEY, animalId INTEGER REFERENCES Animal(id), notes TEXT, poids REAL); CREATE TABLE ActionLog(id INTEGER PRIMARY KEY, event TEXT); CREATE TABLE VenteHistorique(id INTEGER PRIMARY KEY, date TEXT); CREATE TABLE Extra(id INTEGER PRIMARY KEY, val BLOB, txt TEXT); CREATE INDEX s_idx ON Sortie(animalId); CREATE VIEW V AS SELECT id FROM Animal;");
 db.prepare('INSERT INTO Animal VALUES(?,?)').run(7,'DEMO');
 db.prepare('INSERT INTO Sortie VALUES(?,?,?,?)').run(1,7,"Lien ancien 23 ; dates différentes",434.5);
 db.prepare('INSERT INTO ActionLog VALUES(?,?)').run(1,'DEBUT_ENGRAISSEMENT 2026-01-03');
 db.prepare('INSERT INTO VenteHistorique VALUES(?,?)').run(23,'2026-03-19');
 db.prepare('INSERT INTO Extra VALUES(?,?,?)').run(2,Buffer.from([0,5,255]),"é\u0000trèfle");
 const before=await capture(sql=>Promise.resolve(db.prepare(sql).all()));
 const restored=restoreToMemory(before);const after=await capture(sql=>Promise.resolve(restored.prepare(sql).all()));
 assert.deepEqual(after.tables.map(({name,sha256})=>({name,sha256})),before.tables.map(({name,sha256})=>({name,sha256})));
 assert.deepEqual(after.sequences,before.sequences);
 assert.equal(restored.prepare('SELECT notes FROM Sortie').get().notes,"Lien ancien 23 ; dates différentes");
 assert.equal(restored.prepare('SELECT event FROM ActionLog').get().event,'DEBUT_ENGRAISSEMENT 2026-01-03');
 restored.close();db.close();
});
test("Documents : multipage, extraction non validée et photo sanitaire, aucune adresse externe",async()=>{
 const f=k=>'https://firebasestorage.googleapis.com/v0/b/test-bucket/o/'+encodeURIComponent(k)+'?alt=media&token=secret';
 const refs=references({Ordonnance:[{id:'o',photoUrl:f('one'),photoUrls:JSON.stringify([f('one'),f('two')])}],ExtractionOrdonnance:[{id:'e',documentUrl:f('three'),documentUrls:[]}],EvenementSanitaire:[{id:'s',photos:f('one')},{id:'inline',photos:'data:image/png;base64,eA=='},{id:'bad',photos:'https://example.com/x'}]},'test-bucket');
 assert.deepEqual(refs.filter(r=>r.key).map(r=>[r.table,r.index,r.key]),[['Ordonnance',0,'one'],['Ordonnance',1,'two'],['ExtractionOrdonnance',0,'three'],['EvenementSanitaire',0,'one']]);
 assert.equal(JSON.stringify(refs).includes('secret'),false);
 const calls=[];const d=await collectDocuments(refs,async key=>{calls.push(key);return {generation:'42',data:Buffer.from(key)}});
 assert.equal(d.complete,false);assert.equal(d.failures.length,1);assert.deepEqual(calls,['one','two','three']);
 assert.equal(d.objects[0].sha256,hash(Buffer.from('one')));
 assert.equal(d.objects.length,3);
});
test("Limite et document inaccessible : ne jamais déclarer une sauvegarde complète",async()=>{
 const refs=references({Ordonnance:[{id:'a',photoUrl:'gs://test-bucket/a'},{id:'b',photoUrl:'gs://test-bucket/b'}]},'test-bucket');
 const d=await collectDocuments(refs,async key=>key==='a'?{generation:'1',data:Buffer.from('abc')}:Promise.reject(Error('indisponible')),2);
 assert.equal(d.complete,false);assert.equal(d.failures.length,2);
});
test("Archive chiffrée et restaurable seulement avec clé privée, corruption détectée",()=>{
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const payload={snapshot:'fictif',documents:[{data:'dGVzdA==',sha256:hash(Buffer.from('test'))}]};
 const archive=encryptArchive(payload,publicKey);assert.deepEqual(decryptArchive(archive,privateKey),payload);
 const bad={...archive};let b=Buffer.from(bad.data,'base64');b[0]^=1;bad.data=b.toString('base64');assert.throws(()=>decryptArchive(bad,privateKey));
});

test("La phrase reste locale et la clé WebCrypto protégée est déchiffrable par un outil hors ligne",async()=>{
 const {webcrypto}=await import("node:crypto");
 const {unlockBackup}=await import("../scripts/restore-cesam-backup.mjs");
 const c=webcrypto.subtle;
 const pair=await c.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
 const pub=Buffer.from(await c.exportKey("spki",pair.publicKey)),priv=await c.exportKey("pkcs8",pair.privateKey);
 const {createPublicKey}=await import("node:crypto");
 const secret="fixture-uniquement-phrase",salt=webcrypto.getRandomValues(new Uint8Array(16)),iv=webcrypto.getRandomValues(new Uint8Array(12));
 const material=await c.importKey("raw",new TextEncoder().encode(secret),"PBKDF2",false,["deriveKey"]);
 const k=await c.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:600000},material,{name:"AES-GCM",length:256},false,["encrypt"]);
 const wrapped=await c.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode("CESAM-recovery-v1")},k,priv);
 const fixture={format:"CESAM-SECOURS-v1",recovery:{algorithm:"PBKDF2-SHA256-AES-256-GCM",iterations:600000,salt:Buffer.from(salt).toString("base64"),iv:Buffer.from(iv).toString("base64"),wrapped:Buffer.from(wrapped).toString("base64")},archive:encryptArchive({message:"simulation"},createPublicKey({key:pub,format:"der",type:"spki"}))};
 assert.deepEqual(unlockBackup(fixture,secret),{message:"simulation"});assert.throws(()=>unlockBackup(fixture,"incorrect"));
});

test("Les références privées déjà stockées dans CESAM sont résolues dans le bucket prévu",()=>{
 const path="ordonnances/extractions/fixture.pdf",u="/api/documents/ordonnances?path="+encodeURIComponent(path);
 const r=references({Ordonnance:[{id:"a",photoUrl:u},{id:"b",photoUrl:"/api/documents/ordonnances?path="+encodeURIComponent("ordonnances/extractions/../secret")},{id:"c",photoUrl:"https://evil.example/api/documents/ordonnances?path="+encodeURIComponent(path)}]}, "test-bucket");
 assert.deepEqual(r.filter(x=>x.key).map(x=>[x.bucket,x.key]),[["test-bucket",path]]);
 assert.equal(r.filter(x=>x.error).length,2);
});
test("Même double IEEE-754, représentation décimale différente : égalité logique exacte",async()=>{
 const {logicalTableFingerprint}=await import("./sauvegarde-integrale-core.mjs");
 const t=x=>({rows:[["1",x,"CAST(X'41' AS TEXT)"]]});
 assert.equal(logicalTableFingerprint(t("0.30000000000000004")),logicalTableFingerprint(t("3.0000000000000004e-1")));
 assert.notEqual(logicalTableFingerprint(t("0.3")),logicalTableFingerprint(t("0.30000000000000004")));
 assert.notEqual(logicalTableFingerprint(t("3")),logicalTableFingerprint(t("3.0")));
});

test("Données uniquement : exclut les scans intégrés sans perdre les liens ni les autres informations",async()=>{
 const {databaseOnlySnapshot}=await import("./sauvegarde-integrale-core.mjs");
 const db=new DatabaseSync(":memory:");db.exec("CREATE TABLE Ordonnance(id TEXT PRIMARY KEY, photoUrl TEXT, photoUrls TEXT, notes TEXT); CREATE TABLE ExtractionOrdonnance(id TEXT PRIMARY KEY, documentUrl TEXT NOT NULL, documentUrls TEXT);");
 const scanned="data:image/jpeg;base64,fixture-photo";
 db.prepare("INSERT INTO Ordonnance VALUES(?,?,?,?)").run("1",scanned,JSON.stringify([scanned,"/api/documents/ordonnances?path=ordonnances%2Fextractions%2Ffixture.jpg"]),"motif conservé");
 db.prepare("INSERT INTO ExtractionOrdonnance VALUES(?,?,?)").run("2",scanned,null);
 const before=await capture(sql=>Promise.resolve(db.prepare(sql).all()));
 const clean=databaseOnlySnapshot(before);assert.equal(clean.embeddedCopiesExcluded,3);
 const restored=restoreToMemory(clean.snapshot);const o=restored.prepare("SELECT * FROM Ordonnance").get();assert.equal(o.photoUrl,"");assert.equal(o.notes,"motif conservé");assert.equal(JSON.parse(o.photoUrls).length,1);assert.equal(restored.prepare("SELECT documentUrl FROM ExtractionOrdonnance").get().documentUrl,"");assert.equal(db.prepare("SELECT photoUrl FROM Ordonnance").get().photoUrl,scanned);restored.close();db.close();
});
