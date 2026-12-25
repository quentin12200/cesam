import Link from "next/link";
import {prisma} from "@/lib/prisma";
import {getCategorie,getCategorieLabel,formatAge,CATEGORIES_LABELS} from "@/lib/utils";
import {parseRenewalSettings,renewalGenerationForDate} from "@/lib/herd-renewal";
import {readGenerationDraft,generationRepro} from "@/lib/renewal-generation-plan";
import GenerationPlanner from "./GenerationPlanner";
export const dynamic="force-dynamic";
export default async function GenerationsPage(){
 const [animals,config]=await Promise.all([
 prisma.animal.findMany({where:{statut:"ACTIF",sexbov:"F",velagesVache:{none:{}},OR:[{categorie:null},{categorie:{notIn:["ENGRAISSEMENT","A_ENGRAISSER","VACHE"]}}]},select:{id:true,nutrav:true,nobovi:true,danais:true,sexbov:true,estGenisse:true,categorie:true,saillies:{orderBy:[{date:"desc"},{createdAt:"desc"}],take:1,select:{date:true,gestation:{select:{etat:true,dateVelagePrevue:true}}}}},orderBy:{danais:"asc"}}),
 prisma.exploitationConfig.findUnique({where:{id:"singleton"},select:{reproductionRulesJson:true}})
 ]);
 const month=parseRenewalSettings(config?.reproductionRulesJson,65).renewalGenerationStartMonth;
 const current=renewalGenerationForDate(new Date(),month);
 const draft=readGenerationDraft(config?.reproductionRulesJson,current);
 const rows=animals.map(a=>{
 const category=getCategorie(a.sexbov,a.danais,a.estGenisse,a.categorie);
 const repro=generationRepro(a.saillies[0]);
 return {id:a.id,nutrav:a.nutrav,name:a.nobovi,birth:a.danais.toISOString(),age:formatAge(a.danais),category,categoryLabel:getCategorieLabel(a.sexbov,a.danais,a.estGenisse,a.categorie),storedLabel:a.categorie&&a.categorie!==category?CATEGORIES_LABELS[a.categorie as keyof typeof CATEGORIES_LABELS]??null:null,proposed:repro.status==="pleine"&&repro.term?renewalGenerationForDate(repro.term,month):null,repro};
 }).filter(a=>["VELLE","PRESELECTION_GENISSE","PETITE_GENISSE","MOYENNE_GENISSE","GRANDE_GENISSE"].includes(a.category));
 return <main className="mx-auto max-w-4xl space-y-3 p-3 pb-24"><h1 className="text-xl font-black text-emerald-950">Renouvellement</h1><nav aria-label="Renouvellement" className="flex gap-2 rounded-xl bg-slate-100 p-1 text-sm font-bold"><Link href="/troupeau/renouvellement?vue=choix" className="flex flex-1 items-center justify-center rounded-lg px-2 py-3 text-slate-700">Choisir les velles</Link><span aria-current="page" className="flex flex-1 items-center justify-center rounded-lg bg-emerald-950 px-2 py-3 text-white">Gérer les générations</span></nav><GenerationPlanner initial={draft} rows={rows}/></main>;
}
