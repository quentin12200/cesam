import {createHash} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getAuthorizedEmail} from "@/lib/cesam-auth";
import {calfCycleSelect} from "@/lib/weaning-dry-off-data";
import {getCurrentCalvingCycle} from "@/lib/weaning-dry-off";
import {planWeaningCorrection} from "@/lib/weaning-correction";

const types=["SEVRAGE","SEVRAGE_TARISSEMENT_AUTO","SEVRAGE_TARISSEMENT","TARISSEMENT_MANUEL","TARISSEMENT","PATCH_ANIMAL"];
class CorrectionConflict extends Error {}
export async function POST(request:NextRequest){
 if(!await getAuthorizedEmail(request.headers.get("cookie")))return NextResponse.json({error:"Connexion requise."},{status:401});
 if(request.headers.get("origin")!==request.nextUrl.origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const body=await request.json().catch(()=>null);
 const id=typeof body?.calfId==="string"?body.calfId:"";
 const date=typeof body?.expectedDate==="string"?new Date(body.expectedDate):null;
 if(!id||id.length>120||!date||!Number.isFinite(date.getTime())||!["preview","apply"].includes(body?.mode)||(body.mode==="apply"&&typeof body.revision!=="string"))return NextResponse.json({error:"Correction invalide."},{status:400});
 try{
  const result=await prisma.$transaction(async tx=>{
   const calf=await tx.animal.findUnique({where:{id},select:calfCycleSelect});
   if(!calf?.sevreFait||!calf.dateSevrage||calf.dateSevrage.getTime()!==date.getTime())throw new CorrectionConflict("Le sevrage a changé. Actualise la liste.");
   const cycle=calf.statut==="ACTIF"?getCurrentCalvingCycle(calf):null;
   const mother=cycle?{...cycle.mother,cycleId:cycle.cycle.id}:null;
   const logs=await tx.actionLog.findMany({where:{type:{in:types},reverted:false,createdAt:{gte:new Date(date.getTime()-86400000)}},select:{id:true,type:true,createdAt:true,revertData:true}});
   const plan=planWeaningCorrection({...calf,dateSevrage:calf.dateSevrage},mother,logs);
   const revision=createHash("sha256").update(JSON.stringify({id,statut:calf.statut,date:calf.dateSevrage.toISOString(),mother:mother?{id:mother.id,cycleId:mother.cycleId,tarie:mother.tarieFaite,date:mother.dateTarie?.toISOString()??null}:null,...plan})).digest("hex");
   const summary={revision,nutrav:calf.nutrav,name:calf.nobovi,date:calf.dateSevrage.toISOString(),active:calf.statut==="ACTIF",restoreMother:plan.restoreMother,motherCurrentlyTarie:plan.motherCurrentlyTarie,mother:mother?{nutrav:mother.nutrav,name:mother.nobovi}:null};
   if(body.mode==="preview")return summary;
   if(body.revision!==revision)throw new CorrectionConflict("La situation a changé. Vérifie la correction à nouveau.");
   const updated=await tx.animal.updateMany({where:{id,statut:calf.statut,sevreFait:true,dateSevrage:date},data:{sevreFait:false,dateSevrage:null}});
   if(updated.count!==1)throw new CorrectionConflict("Le sevrage a changé.");
   if(plan.restoreMother&&mother){
     const changed=await tx.animal.updateMany({where:{id:mother.id,statut:"ACTIF",tarieFaite:true,dateTarie:mother.dateTarie},data:{tarieFaite:false,dateTarie:null}});
     if(changed.count!==1)throw new CorrectionConflict("Le tarissement a changé. Aucune correction effectuée.");
   }
   if(plan.originalLogId){
     const claimed=await tx.actionLog.updateMany({where:{id:plan.originalLogId,reverted:false},data:{reverted:true,revertedAt:new Date()}});
     if(claimed.count!==1)throw new CorrectionConflict("L'action a changé. Aucune correction effectuée.");
   }
   await tx.actionLog.create({data:{type:"CORRECTION_SEVRAGE",description:`Annulation du sevrage de ${calf.nutrav}${plan.restoreMother&&mother? ` et de son tarissement automatique (${mother.nutrav})` : ""}`,revertData:JSON.stringify({calfId:id,ancienneDateSevrage:date.toISOString(),statut:calf.statut,mother:mother?{id:mother.id,ancienneDateTarie:mother.dateTarie?.toISOString()??null,ancienneTarieFaite:mother.tarieFaite,corrigee:plan.restoreMother}:null,originalLogId:plan.originalLogId})}});
   return {...summary,ok:true};
  });
  return NextResponse.json(result,{headers:{"Cache-Control":"no-store"}});
 }catch(e){if(e instanceof CorrectionConflict)return NextResponse.json({error:e.message},{status:409});console.error("Correction sevrage impossible",e);return NextResponse.json({error:"Correction impossible. Aucune donnée n'a été modifiée."},{status:503});}
}
