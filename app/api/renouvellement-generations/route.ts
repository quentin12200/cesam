import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getAuthorizedEmail} from "@/lib/cesam-auth";
import {randomUUID} from "node:crypto";
import {readGenerationDraft,validateGenerationDraft,mergeGenerationDraft} from "@/lib/renewal-generation-plan";
export async function PATCH(request:Request){
 if(!await getAuthorizedEmail(request.headers.get("cookie")))return NextResponse.json({error:"Connexion requise"},{status:401});
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée"},{status:403});
 const raw=await request.text();if(raw.length>100000)return NextResponse.json({error:"Brouillon trop volumineux"},{status:400});
 let draft;try{draft=validateGenerationDraft(JSON.parse(raw));}catch{draft=null;}
 if(!draft)return NextResponse.json({error:"Brouillon invalide"},{status:400});
 const validated=draft;
 try{
 const result=await prisma.$transaction(async tx=>{
  const config=await tx.exploitationConfig.findUnique({where:{id:"singleton"},select:{reproductionRulesJson:true}});
  const previous=readGenerationDraft(config?.reproductionRulesJson,validated.campaign);
  if(previous.revision!==validated.revision)return null;
  const ids=Object.keys(validated.assignments);
  const count=await tx.animal.count({where:{id:{in:ids},statut:"ACTIF",sexbov:"F",velagesVache:{none:{}},OR:[{categorie:null},{categorie:{notIn:["ENGRAISSEMENT","A_ENGRAISSER","VACHE"]}}]}});
  if(count!==ids.length)return null;
  const saved={...validated,revision:randomUUID()};
  const json=mergeGenerationDraft(config?.reproductionRulesJson,saved);
  if(config){const update=await tx.exploitationConfig.updateMany({where:{id:"singleton",reproductionRulesJson:config.reproductionRulesJson},data:{reproductionRulesJson:json}});if(update.count!==1)return null;}
  else await tx.exploitationConfig.create({data:{id:"singleton",reproductionRulesJson:json}});
  return saved;
 });
 if(!result)return NextResponse.json({error:"Les données ont changé. Actualise avant de sauvegarder."},{status:409});
 return NextResponse.json({draft:result},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"Brouillon non enregistré. Aucun animal modifié."},{status:503});}
}
