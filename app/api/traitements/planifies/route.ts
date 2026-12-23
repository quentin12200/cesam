import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";
import { matchPlannedMedication, plannedMedicationName } from "@/lib/planned-action-medication";
import { validEchoDate } from "@/lib/echo-session-extras";
import { normaliserUniteDose } from "@/lib/dose-units";
import { delaiRenseigne } from "@/lib/withdrawal";
import { logAction, type RevertStep } from "@/lib/action-log";

class Conflit extends Error {}
export async function POST(request:NextRequest){
 const b=await request.json();
 const ids:string[]=Array.isArray(b.eventIds)?[...new Set<string>(b.eventIds.filter((x:unknown):x is string=>typeof x==="string"&&x.length>0))]:[];
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris"}).format(new Date());
 const text=(x:unknown)=>typeof x==="string"?x.trim():"";
 const unite=normaliserUniteDose(text(b.uniteDosage)), medId=text(b.medicamentId), voie=text(b.voie), executant=text(b.executant);
 const duree=b.doseUnique===true?1:Number(b.dureeJours);
 if(!ids.length||ids.length>200||!medId||!voie||!executant||!validEchoDate(b.dateDebut)||b.dateDebut>today||typeof b.dose!=="number"||!Number.isFinite(b.dose)||b.dose<=0||!unite||!Number.isSafeInteger(duree)||duree<1||[b.delaiAttenteViandeJ,b.delaiAttenteLaitJ].some(v=>v!=null&&!delaiRenseigne(v)))return NextResponse.json({error:"Vérifie les animaux, la date réelle, la voie, la dose et les délais."},{status:400});
 const complete=b.completePlannedAction===true;
 try{
  const result=await prisma.$transaction(async tx=>{
   const [events,meds]=await Promise.all([
    tx.evenementSanitaire.findMany({where:{id:{in:ids}},select:{id:true,animalId:true,type:true,categorie:true,resolu:true,dateResolu:true,animal:{select:{statut:true}},traitements:{select:{medicamentId:true,dateDebut:true}}}}),
    tx.medicament.findMany({where:{actif:true},select:{id:true,nom:true}}),
   ]);
   const med=meds.find(m=>m.id===medId);
   if(!med||events.length!==ids.length||new Set(events.map(e=>e.animalId)).size!==events.length||events.some(e=>e.resolu||e.animal.statut!=="ACTIF"||!isPlannedEchoAction(e)||plannedMedicationName(e.type)==="a reverifier"||plannedMedicationName(e.type)!==plannedMedicationName(events[0].type)))throw new Conflit("Les actions ont changé. Actualise Ma journée.");
   if(complete&&events.some(e=>matchPlannedMedication(e.type,meds)?.id!==med.id))throw new Conflit("Le médicament ne correspond pas à toutes les actions prévues.");
   const date=new Date(b.dateDebut);
   if(events.some(e=>e.traitements.some(t=>t.medicamentId===med.id&&t.dateDebut.toISOString().slice(0,10)===b.dateDebut)))throw new Conflit("Un traitement identique est déjà enregistré pour cette date. Vérifie avant de recommencer.");
   const undo:RevertStep[]=[];
   for(const e of events){
    const claim=await tx.evenementSanitaire.updateMany({where:{id:e.id,resolu:false,type:e.type,categorie:e.categorie},data:complete?{resolu:true,dateResolu:new Date()}:{resolu:false}});
    if(claim.count!==1)throw new Conflit("Une action a déjà été réalisée. Rien n’a été enregistré.");
    const t=await tx.traitement.create({data:{animalId:e.animalId,evenementId:e.id,medicamentId:med.id,medicamentNom:med.nom,dateDebut:date,dureeJours:duree,doseUnique:b.doseUnique===true,voie,executant,dose:b.dose,uniteDosage:unite,frequence:b.doseUnique===true?null:text(b.frequence)||null,motif:text(b.motif)||null,delaiAttenteViandeJ:b.delaiAttenteViandeJ??null,delaiAttenteLaitJ:b.delaiAttenteLaitJ??null,notes:[text(b.notes),(b.delaiAttenteViandeJ==null||b.delaiAttenteLaitJ==null)?"[DELAIS_A_COMPLETER]":""].filter(Boolean).join("\n")||null,statut:b.doseUnique===true?"TERMINE":"EN_COURS"}});
    undo.push({op:"delete",model:"traitement",id:t.id});
    if(complete)undo.push({op:"update",model:"evenementSanitaire",where:{id:e.id},data:{resolu:false,dateResolu:e.dateResolu?.toISOString()??null}});
   }
   return {count:events.length,undo,nom:med.nom};
  },{isolationLevel:"Serializable"});
  try{await logAction("CREATE_TRAITEMENT",`Traitement ${result.nom} · ${result.count} animaux`,result.undo)}catch{}
  return NextResponse.json({count:result.count},{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Conflit?e.message:"Enregistrement non confirmé. Actualise avant de réessayer."},{status:409})}
}
