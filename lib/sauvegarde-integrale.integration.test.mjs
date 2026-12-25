import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {PrismaClient} from "@prisma/client";
import {PrismaLibSql} from "@prisma/adapter-libsql";
import {capture,hash} from "./sauvegarde-integrale-core.mjs";
import {restoreIsolated} from "../scripts/restore-cesam-backup.mjs";
test("Capture transactionnelle via le vrai adaptateur Prisma/libSQL, restauration locale et pièces",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"cesam-backup-fixture-")),file=path.join(dir,"source.sqlite"),output=path.join(dir,"restored");
 let client;
 try{
  const db=new DatabaseSync(file);
  db.exec("CREATE TABLE Animal(id INTEGER PRIMARY KEY, nom TEXT); CREATE TABLE Sortie(id INTEGER PRIMARY KEY, animalId INTEGER REFERENCES Animal(id), notes TEXT); CREATE TABLE ActionLog(id INTEGER PRIMARY KEY, detail TEXT);");
  db.prepare("INSERT INTO Animal VALUES(?,?)").run(1,"FICTIF");
  db.prepare("INSERT INTO Sortie VALUES(?,?,?)").run(1,1,"Lien historique 2 - date de vente différente");
  db.prepare("INSERT INTO ActionLog VALUES(?,?)").run(1,"Début engraissement");
  db.close();
  client=new PrismaClient({adapter:new PrismaLibSql({url:pathToFileURL(file).href})});
  const snapshot=await client.$transaction(tx=>capture(sql=>tx.$queryRawUnsafe(sql)),{timeout:10000});
  assert.equal(snapshot.tables.length,3);
  const bytes=Buffer.from("pièce de test");
  const payload={format:"CESAM-INTEGRAL-v1",snapshot,complete:true,documents:{objects:[{key:"fixture/page.pdf",generation:"1",contentType:"application/pdf",size:bytes.length,sha256:hash(bytes),data:bytes.toString("base64")}],refs:[{table:"Ordonnance",id:"fixture",index:0,key:"fixture/page.pdf"}],failures:[]}};
  const result=await restoreIsolated(payload,output);
  assert.deepEqual(result,{tables:3,documents:1,missing:0,complete:true,scope:"integral",documentsExcluded:false});
  const dataOnly=await restoreIsolated({format:"CESAM-INTEGRAL-v1",scope:"database-only",snapshot,complete:true,documents:{objects:[],refs:[],failures:[],excluded:true}},path.join(dir,"data-only"));
  assert.deepEqual(dataOnly,{tables:3,documents:0,missing:0,complete:true,scope:"database-only",documentsExcluded:true});
  assert.equal(fs.readdirSync(path.join(dir,"data-only","pieces")).length,0);
  const local=new DatabaseSync(path.join(output,"cesam-restore.sqlite"),{readOnly:true});
  assert.equal(local.prepare("SELECT notes FROM Sortie").get().notes,"Lien historique 2 - date de vente différente");local.close();
  const doc=fs.readdirSync(path.join(output,"pieces"))[0];
  assert.deepEqual(fs.readFileSync(path.join(output,"pieces",doc)),bytes);
 }finally{if(client)await client.$disconnect();fs.rmSync(dir,{recursive:true,force:true});}
});
