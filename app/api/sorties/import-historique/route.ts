import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthorizedEmail } from "@/lib/cesam-auth";
import { empreinteSauvegarde } from "@/lib/synel-sauvegarde.mjs";
import { lireLotVentes, preparerVentes, donneesVente } from "@/lib/ventes-historiques";
export const maxDuration=60;

class EtatObsolete extends Error {}
async function etat(db:Prisma.TransactionClient) {
  const [animaux,sorties,velages,veauxVelage,ventesHistoriques]=await Promise.all([
    db.animal.findMany({orderBy:{id:"asc"}}),
    db.sortie.findMany({orderBy:{id:"asc"}}),
    db.velage.findMany({orderBy:{id:"asc"}}),
    db.veauVelage.findMany({orderBy:{id:"asc"}}),
    db.venteHistorique.findMany({orderBy:{id:"asc"}}),
  ]);
  return {animaux,sorties,velages,veauxVelage,ventesHistoriques};
}
export async function GET(request:Request){
  if(!await getAuthorizedEmail(request.headers.get("cookie")))return NextResponse.json({error:"Connexion requise"},{status:401});
  try {
    const donnees=await prisma.$transaction(tx=>etat(tx),{timeout:45000});
    const empreinte=empreinteSauvegarde(donnees);
    const date=new Date().toISOString();
    return new Response(JSON.stringify({format:"cesam-ventes-sauvegarde-v1",date,empreinte,
      effectifs:{animaux:donnees.animaux.length,sorties:donnees.sorties.length,velages:donnees.velages.length,veauxVelage:donnees.veauxVelage.length,ventesHistoriques:donnees.ventesHistoriques.length},donnees}),
      {headers:{"Content-Type":"application/json; charset=utf-8","Content-Disposition":`attachment; filename="cesam-sauvegarde-ventes-${date.slice(0,10)}.json"`,
        "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }catch{return NextResponse.json({error:"Sauvegarde indisponible. Aucune écriture."},{status:500});}
}
export async function POST(request:Request){
  if(!await getAuthorizedEmail(request.headers.get("cookie")))return NextResponse.json({error:"Connexion requise"},{status:401});
  let mode:"apercu"|"import",lot:ReturnType<typeof lireLotVentes>,empreinte:unknown,sauvegarde:unknown;
  try {
    if(Number(request.headers.get("content-length")??0)>600000)throw new Error("Lot trop volumineux.");
    const raw=await request.text();if(raw.length>600000)throw new Error("Lot trop volumineux.");
    const body=JSON.parse(raw);
    if(body.mode!=="apercu"&&body.mode!=="import")throw new Error("Action invalide.");
    if(body.montantsHT!==true)throw new Error("Confirme que les montants sont hors taxes.");
    mode=body.mode;lot=lireLotVentes(body.lot);empreinte=body.empreinte;sauvegarde=body.sauvegarde;
    if(mode==="import"&&(typeof empreinte!=="string"||!/^[a-f0-9]{64}$/.test(empreinte)||typeof sauvegarde!=="string"||!/^[a-f0-9]{64}$/.test(sauvegarde)))throw new Error("Aperçu et sauvegarde requis.");
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Lot invalide."},{status:400});}
  try{
    if(mode==="apercu"){
      const plan=preparerVentes(lot,await prisma.$transaction(tx=>etat(tx),{timeout:45000}));
      return NextResponse.json({ventes:plan.actions.length,fichesACreer:plan.actions.filter(a=>a.aCreer).length,archivesACompleter:plan.actions.filter(a=>!a.aCreer).length,
        detailsALier:plan.actions.filter(a=>a.detailId).length,veaux:plan.actions.filter(a=>a.ligne.categorie==="veau").length,vaches:plan.actions.filter(a=>a.ligne.categorie==="vache").length,
        anciennesVentesRapprochees:plan.actions.filter(a=>a.ancienneVenteId).length,anciensLibellesCorriges:plan.actions.filter(a=>a.categorieHistoriqueCorrigee).length,montantDejaComptabiliseHT:Math.round(plan.actions.filter(a=>a.ancienneVenteId).reduce((s,a)=>s+a.ligne.montant,0)*100)/100,
        montantHT:Math.round(plan.actions.reduce((s,a)=>s+a.ligne.montant,0)*100)/100,empreinte:plan.empreinte,ecarts:plan.ecarts,dejaPresents:plan.dejaPresents.length});
    }
    const resultat=await prisma.$transaction(async tx=>{
      const donnees=await etat(tx);
      if(empreinteSauvegarde(donnees)!==sauvegarde)throw new EtatObsolete("La base a changé depuis la sauvegarde. Relance l’aperçu et télécharge une nouvelle copie.");
      const plan=preparerVentes(lot,donnees);
      if(plan.empreinte!==empreinte||plan.ecarts.length)throw new EtatObsolete("Le rapprochement n’est plus identique ou contient des écarts. Aucune écriture.");
      const nouvelles=plan.actions.filter(a=>a.aCreer);
      const animaux=nouvelles.map(a=>({id:a.animalId,nunati:a.ligne.national,numeroNational:a.ligne.national,nutrav:a.ligne.travail,nobovi:a.ligne.nom,
        danais:new Date(a.ligne.naissance),sexbov:a.ligne.sexe,statut:"SORTI",race:"INCONNUE",categorie:a.ligne.categorie==="vache"?"VACHE":a.ligne.sexe==="M"?"VEAU_M":"VELLE",
        mereId:a.mereId,notes:"Archive Synel · date de sortie déclarée : "+a.ligne.sortie+" · vente historique Excel validée"}));
      // Tous les animaux sont créés avant de rattacher les détails de naissance et ventes.
      for(let i=0;i<animaux.length;i+=40)await tx.animal.createMany({data:animaux.slice(i,i+40)});
      const liens=plan.actions.filter(a=>a.detailId).map(a=>({id:a.detailId!,animalId:a.animalId}));
      let rattaches=0;
      for(let i=0;i<liens.length;i+=40){
        const lotLiens=liens.slice(i,i+40);
        const compte=await tx.$executeRaw(Prisma.sql`UPDATE "VeauVelage" SET "animalId" = CASE "id" ${Prisma.join(lotLiens.map(l=>Prisma.sql`WHEN ${l.id} THEN ${l.animalId}`)," ")} ELSE "animalId" END WHERE "id" IN (${Prisma.join(lotLiens.map(l=>l.id))}) AND "animalId" IS NULL`);
        if(compte!==lotLiens.length)throw new EtatObsolete("Un lien de naissance a changé. Aucun import effectué.");
        rattaches+=compte;
      }
      const sorties=plan.actions.map(a=>donneesVente(a.ligne,a.animalId,a.ancienneVenteId,a.ancienAcheteur,a.ancienneDate));
      for(let i=0;i<sorties.length;i+=40)await tx.sortie.createMany({data:sorties.slice(i,i+40)});
      return {ventes:sorties.length,fichesCreees:animaux.length,archivesCompletees:plan.actions.length-animaux.length,detailsRattaches:rattaches,anciennesVentesRapprochees:plan.actions.filter(a=>a.ancienneVenteId).length,dejaPresents:plan.dejaPresents.length};
    },{timeout:45000});
    return NextResponse.json(resultat);
  }catch(e){
    if(e instanceof EtatObsolete)return NextResponse.json({error:e.message},{status:409});
    console.error("[CESAM] import historique ventes",e instanceof Error?e.name:"Erreur");
    return NextResponse.json({error:"Import impossible ; transaction annulée. Relance l’aperçu."},{status:500});
  }
}
