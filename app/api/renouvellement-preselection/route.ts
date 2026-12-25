import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getAuthorizedEmail} from "@/lib/cesam-auth";
import {getCategorie} from "@/lib/utils";
import {preselectionTarget} from "@/lib/renewal-decision";
export async function PATCH(request:Request){
 if(!await getAuthorizedEmail(request.headers.get("cookie")))return NextResponse.json({error:"Connexion requise"},{status:401});
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée"},{status:403});
 const raw=await request.text();if(raw.length>1024)return NextResponse.json({error:"Demande invalide"},{status:400});
 let body;try{body=JSON.parse(raw);}catch{return NextResponse.json({error:"Demande invalide"},{status:400});}
 if(typeof body?.id!=="string"||!["preselectionner","retirer"].includes(body?.action))return NextResponse.json({error:"Demande invalide"},{status:400});
 try{
 const result=await prisma.$transaction(async tx=>{
  const a=await tx.animal.findUnique({where:{id:body.id},select:{id:true,nutrav:true,sexbov:true,statut:true,danais:true,estGenisse:true,categorie:true,updatedAt:true,velagesVache:{take:1,select:{id:true}}}});
  if(!a)return null;
  const target=preselectionTarget({sexbov:a.sexbov,statut:a.statut,effectiveCategory:getCategorie(a.sexbov,a.danais,a.estGenisse,a.categorie),hasCalving:a.velagesVache.length>0},body.action);
  if(!target)return null;
  const lock=await tx.animal.updateMany({where:{id:a.id,statut:"ACTIF",sexbov:"F",updatedAt:a.updatedAt,categorie:a.categorie,velagesVache:{none:{}}},data:{categorie:target,updatedAt:new Date(Math.max(Date.now(),a.updatedAt.getTime()+1))}});
  if(lock.count!==1)return null;
  const desc=(target==="PRESELECTION_GENISSE"?"Présélection : ":"Présélection retirée : ")+a.nutrav;
  const log=await tx.actionLog.create({data:{type:"PATCH_ANIMAL",description:desc,revertData:JSON.stringify([{op:"update",model:"animal",where:{id:a.id},data:{categorie:a.categorie}}])}});
  return {success:true,category:target,_undoId:log.id,_undoDesc:desc};
 });
 return result?NextResponse.json(result):NextResponse.json({error:"La catégorie ou la fiche a changé. Actualise avant de réessayer."},{status:409});
 }catch{return NextResponse.json({error:"Présélection non enregistrée."},{status:503});}
}
