import Link from "next/link";
import {prisma} from "@/lib/prisma";
import {getCategorie,getCategorieLabel} from "@/lib/utils";
import {estimateMotherEntryDate,parseRenewalSettings,renewalGenerationForDate} from "@/lib/herd-renewal";
import {readGenerationDraft} from "@/lib/renewal-generation-plan";
import GenerationPlanner from "./GenerationPlanner";
export const dynamic="force-dynamic";
export default async function GenerationsPage(){
 const [animals,config]=await Promise.all([
 prisma.animal.findMany({where:{statut:"ACTIF",sexbov:"F",velagesVache:{none:{}},OR:[{categorie:null},{categorie:{notIn:["ENGRAISSEMENT","A_ENGRAISSER","VACHE"]}}]},select:{id:true,nutrav:true,nobovi:true,danais:true,sexbov:true,estGenisse:true,categorie:true,saillies:{orderBy:{date:"desc"},take:1,select:{gestation:{select:{etat:true,dateVelagePrevue:true}}}}},orderBy:{danais:"asc"}}),
 prisma.exploitationConfig.findUnique({where:{id:"singleton"},select:{reproductionRulesJson:true}})
 ]);
 const month=parseRenewalSettings(config?.reproductionRulesJson,65).renewalGenerationStartMonth;
 const current=renewalGenerationForDate(new Date(),month);
 const draft=readGenerationDraft(config?.reproductionRulesJson,current);
 const rows=animals.map(a=>{
 const category=getCategorie(a.sexbov,a.danais,a.estGenisse,a.categorie);
 const g=a.saillies[0]?.gestation;
 const confirmed=g?.dateVelagePrevue&&["VERT","ROSE"].includes(g.etat)?g.dateVelagePrevue:null;
 const predicted=estimateMotherEntryDate({birthDate:a.danais,expectedCalvingDate:confirmed,firstCalvingAverageMonths:36});
 return {id:a.id,nutrav:a.nutrav,name:a.nobovi,birth:a.danais.toISOString(),category,categoryLabel:getCategorieLabel(a.sexbov,a.danais,a.estGenisse,a.categorie),stored:a.categorie,proposed:renewalGenerationForDate(predicted,month),confirmed:confirmed!==null};
 }).filter(a=>["VELLE","PRESELECTION_GENISSE","PETITE_GENISSE","MOYENNE_GENISSE","GRANDE_GENISSE"].includes(a.category));
 return <main className="mx-auto max-w-4xl space-y-3 p-3 pb-24"><Link href="/troupeau/renouvellement" className="inline-flex min-h-11 items-center font-semibold text-emerald-900">← Renouvellement</Link><h1 className="text-xl font-black text-emerald-950">Préparer mes générations</h1><GenerationPlanner initial={draft} rows={rows}/></main>;
}
