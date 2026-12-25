import "server-only";
import { prisma } from "@/lib/prisma";
import { herdMaternalRows, type HerdPeriod } from "@/lib/maternal-herd";
import { saleWeightQualities } from "@/lib/sale-weight-quality-data";
export async function getHerdMaternalRows(period:HerdPeriod){
  const calf={id:true,mereId:true,nunati:true,numeroNational:true,nutrav:true,nobovi:true,danais:true,sexbov:true,statut:true,categorie:true,estGenisse:true,sevreFait:true,dateSevrage:true,
    pesees:{select:{date:true,poids:true}},sortie:{select:{date:true,type:true,categorieSortie:true,modeVente:true,poids:true,poidsVif:true,poidsVifVente:true,poidsCarcasse:true,acheteur:true,prixDefinitifHT:true,notes:true}}} as const;
  const [herd,qualities]=await Promise.all([
    prisma.animal.findMany({where:{sexbov:"F",OR:[{velagesVache:{some:{}}},{veaux:{some:{}}},{statut:"ACTIF",categorie:{in:["VACHE","ENGRAISSEMENT","A_ENGRAISSER"]}}]},
      select:{id:true,nutrav:true,nobovi:true,danais:true,statut:true,notes:true,race:true,sortie:{select:{date:true}},veaux:{select:calf},
        velagesVache:{select:{id:true,date:true,qualificatif:true,sousType:true,nombreVeaux:true,jumeaux:true,notes:true,pereNom:true,veau:{select:calf},veauxDetails:{select:{id:true,statut:true,nunati:true,nutrav:true,nom:true,sexe:true,animal:{select:calf}}}}}}},
    ),
    saleWeightQualities()
  ]);
  return herdMaternalRows(herd,new Date(),period,qualities);
}
