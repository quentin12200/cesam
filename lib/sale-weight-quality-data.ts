import { prisma } from "@/lib/prisma";
import { classifySaleWeights } from "@/lib/sale-weight-quality";

// Lecture seule. Pour une fiche individuelle, la comparaison se limite au jour de sortie.
export async function saleWeightQualities(date?:Date){
  const start=date?new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())):null;
  const end=start?new Date(+start+86400000):null;
  const sales=await prisma.sortie.findMany({
    where:{type:{in:["ELEVAGE","BOUCHERIE"]},...(start&&end?{date:{gte:start,lt:end}}:{})},
    select:{animalId:true,date:true,type:true,categorieSortie:true,sexeSortie:true,modeVente:true,poids:true,poidsVifVente:true,poidsVif:true,poidsCarcasse:true,acheteur:true,notes:true,animal:{select:{sexbov:true,danais:true}}},
  });
  return classifySaleWeights(sales);
}
