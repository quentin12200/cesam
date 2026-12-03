import { buildEchoRecap } from "@/lib/echo-recap";
import { isStandaloneEchoInRecap, summarizeEchoHistory } from "@/lib/echo-history";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addDays, differenceInDays } from "date-fns";
import { logAction, RevertStep } from "@/lib/action-log";
import { buildStandaloneNegativeEchoPlan } from "@/lib/standalone-negative-echo";

const DUREE_GESTATION = 285; // jours — Blonde Aquitaine

async function recordStandaloneNegativeEcho(animalId: string, date: string, remarque: unknown) {
  const echoDate = new Date(date);
  if (Number.isNaN(echoDate.getTime())) {
    return NextResponse.json({ error: "Date d’échographie invalide" }, { status: 400 });
  }

  const animal = await prisma.animal.findFirst({
    where: { id: animalId, sexbov: "F" },
    select: {
      id: true,
      aEchographier: true,
      reproductionEtatManuel: true,
      reproductionEtatPrecedent: true,
      reproductionEtatModifieAt: true,
      demandesEchographie: {
        where: { etat: "A_FAIRE" },
        select: {
          id: true,
          origine: true,
          etat: true,
          clotureeAt: true,
          requestKey: true,
          observation: true,
        },
      },
    },
  });
  if (!animal) {
    return NextResponse.json({ error: "Vache non trouvée" }, { status: 404 });
  }

  const observation = typeof remarque === "string" ? remarque : undefined;
  const plan = buildStandaloneNegativeEchoPlan(animal, echoDate, observation);
  let createdRequestId: string | null = null;

  await prisma.$transaction(async (tx) => {
    await tx.animal.update({ where: { id: animal.id }, data: plan.animalUpdate });
    for (const request of plan.requestUpdates) {
      await tx.demandeEchographie.update({ where: { id: request.id }, data: request.data });
    }
    if (plan.requestCreate) {
      const created = await tx.demandeEchographie.create({
        data: plan.requestCreate,
        select: { id: true },
      });
      createdRequestId = created.id;
    }
  });

  const desc = "Échographie négative enregistrée sans saillie ou IA connue";
  let undoId = "";
  try {
    const revertSteps: RevertStep[] = [
      {
        op: "update",
        model: "animal",
        where: { id: animal.id },
        data: {
          aEchographier: animal.aEchographier,
          reproductionEtatManuel: animal.reproductionEtatManuel,
          reproductionEtatPrecedent: animal.reproductionEtatPrecedent,
          reproductionEtatModifieAt: animal.reproductionEtatModifieAt,
        },
      },
      ...animal.demandesEchographie.map((request) => ({
        op: "update" as const,
        model: "demandeEchographie",
        where: { id: request.id },
        data: {
          etat: request.etat,
          clotureeAt: request.clotureeAt,
          requestKey: request.requestKey,
          observation: request.observation,
        },
      })),
    ];
    if (createdRequestId) revertSteps.push({ op: "delete", model: "demandeEchographie", id: createdRequestId });
    undoId = await logAction("CREATE_ECHOGRAPHIE", desc, revertSteps);
  } catch {}

  return NextResponse.json({
    animalId: animal.id,
    saillieId: null,
    dateEcho: echoDate.toISOString(),
    resultatEcho: "VIDE",
    observationEcho: observation?.trim() || null,
    _undoId: undoId,
    _undoDesc: desc,
  }, { status: 201 });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { animalId, saillieId, date, resultat, dateVelagePrevue: dateVelagePrevueStr, joursGestation, remarque, updateTaureau, taureauId } = body;

    if (!date || !resultat || !["PLEINE", "VIDE"].includes(resultat)) {
      return NextResponse.json({ error: "date et résultat sont requis" }, { status: 400 });
    }
    if (resultat === "VIDE" && !saillieId) {
      if (!animalId || typeof animalId !== "string") {
        return NextResponse.json({ error: "animalId est requis sans saillie ou IA" }, { status: 400 });
      }
      return recordStandaloneNegativeEcho(animalId, date, remarque);
    }
    if (!saillieId) {
      return NextResponse.json({ error: "Une saillie ou une IA est requise pour une échographie pleine" }, { status: 400 });
    }

    const saillie = await prisma.saillie.findUnique({
      where: { id: saillieId },
      include: { gestation: true },
    });

    if (!saillie) {
      return NextResponse.json({ error: "Saillie non trouvée" }, { status: 404 });
    }

    if (animalId && animalId !== saillie.animalId) return NextResponse.json({error:"Saillie incompatible avec cet animal"},{status:409});
    if (updateTaureau === true && taureauId !== null && (typeof taureauId !== "string" || !await prisma.taureau.findUnique({where:{id:taureauId},select:{id:true}}))) return NextResponse.json({error:"Taureau introuvable"},{status:400});

    // Capture previous states for undo
    const prevGestation = saillie.gestation ? { ...saillie.gestation } : null;
    const prevAnimal = await prisma.animal.findUnique({ where: { id: saillie.animalId }, select: { aEchographier: true } });
    const prevAEchographier = prevAnimal?.aEchographier ?? false;
    const activeRequests = await prisma.demandeEchographie.findMany({
      where: { animalId: saillie.animalId, etat: "A_FAIRE", OR: [{ saillieId }, { saillieId: null }] },
      select: { id: true, etat: true, clotureeAt: true, requestKey: true },
    });

    const nouvelEtat = resultat === "PLEINE" ? "VERT" : "ROUGE";

    let dateVelagePrevue: Date | undefined;
    let joursGestationFinal: number | undefined;

    if (resultat === "PLEINE") {
      if (dateVelagePrevueStr) {
        // Date fournie directement par le formulaire (mode précis)
        dateVelagePrevue = new Date(dateVelagePrevueStr);
        joursGestationFinal = DUREE_GESTATION - differenceInDays(dateVelagePrevue, new Date(date));
      } else if (joursGestation) {
        // Compatibilité ascendante
        dateVelagePrevue = addDays(new Date(date), DUREE_GESTATION - joursGestation);
        joursGestationFinal = joursGestation;
      } else {
        // Fallback: calculer depuis la date de saillie
        dateVelagePrevue = addDays(new Date(saillie.date), DUREE_GESTATION);
        joursGestationFinal = differenceInDays(new Date(date), new Date(saillie.date));
      }
    }

    const gestationData = {
      etat: nouvelEtat,
      dateEcho: new Date(date),
      resultatEcho: resultat,
      observationEcho: typeof remarque === "string" ? remarque.trim() || null : null,
      joursGestation: joursGestationFinal ?? null,
      dateVelagePrevue: dateVelagePrevue ?? null,
      updatedAt: new Date(),
    };

    const gestation = await prisma.$transaction(async tx => {
      const saved = await tx.gestation.upsert({where:{saillieId},create:{saillieId,...gestationData},update:gestationData});
      await tx.demandeEchographie.updateMany({
        where:{animalId:saillie.animalId,etat:"A_FAIRE",origine:"AUTOMATIQUE",OR:[{saillieId},{saillieId:null}]},
        data:{etat:"REALISEE",clotureeAt:new Date(date)}
      });
      await tx.demandeEchographie.updateMany({
        where:{animalId:saillie.animalId,etat:"A_FAIRE",origine:"MANUELLE",OR:[{saillieId},{saillieId:null}]},
        data:{etat:"REALISEE",clotureeAt:new Date(date),requestKey:null}
      });
      const remaining=await tx.demandeEchographie.count({where:{animalId:saillie.animalId,etat:"A_FAIRE"}});
      await tx.animal.update({where:{id:saillie.animalId},data:{aEchographier:remaining>0}});
      if(updateTaureau===true) await tx.saillie.update({where:{id:saillieId},data:{taureauId:typeof taureauId==="string"&&taureauId?taureauId:null}});
      return saved;
    });

    const desc = `Échographie ${resultat === "PLEINE" ? "positive" : "négative"} enregistrée`;
    let undoId = "";
    try {
      const revertSteps: RevertStep[] = [];
      if (prevGestation) {
        // Gestation existed before — revert to previous state
        revertSteps.push({
          op: "update",
          model: "gestation",
          where: { id: prevGestation.id },
          data: {
            etat: prevGestation.etat,
            dateEcho: prevGestation.dateEcho,
            resultatEcho: prevGestation.resultatEcho,
            observationEcho: prevGestation.observationEcho,
            joursGestation: prevGestation.joursGestation,
            dateVelagePrevue: prevGestation.dateVelagePrevue,
          },
        });
      } else {
        // Gestation was created new — delete it
        revertSteps.push({ op: "delete", model: "gestation", id: gestation.id });
      }
      // Restore animal's aEchographier flag
      revertSteps.push({ op: "update", model: "animal", where: { id: saillie.animalId }, data: { aEchographier: prevAEchographier } });
      for (const echoRequest of activeRequests) {
        revertSteps.push({
          op: "update",
          model: "demandeEchographie",
          where: { id: echoRequest.id },
          data: { etat: echoRequest.etat, clotureeAt: echoRequest.clotureeAt, requestKey: echoRequest.requestKey },
        });
      }
      if (updateTaureau === true) {
        revertSteps.push({
          op: "update",
          model: "saillie",
          where: { id: saillieId },
          data: { taureauId: saillie.taureauId },
        });
      }

      undoId = await logAction("CREATE_ECHOGRAPHIE", desc, revertSteps);
    } catch {}

    return NextResponse.json({ ...gestation, _undoId: undoId, _undoDesc: desc }, { status: saillie.gestation ? 200 : 201 });
  } catch (err) {
    console.error("POST /api/echographies error:", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    if (request.nextUrl.searchParams.get("historique") === "1") {
      const oldest = new Date();
      oldest.setUTCDate(oldest.getUTCDate() - 365);
      oldest.setUTCHours(0, 0, 0, 0);
      const [gestations, requests] = await Promise.all([
        prisma.gestation.findMany({
          where: { dateEcho: { gte: oldest }, resultatEcho: { in: ["PLEINE", "VIDE"] } },
          select: { dateEcho: true, resultatEcho: true, saillie: { select: { animalId: true } } },
        }),
        prisma.demandeEchographie.findMany({
          where: { etat: "REALISEE", clotureeAt: { gte: oldest } },
          select: { clotureeAt: true, saillieId: true, animal: { select: { id: true, reproductionEtatManuel: true, reproductionEtatModifieAt: true } } },
        }),
      ]);
      return NextResponse.json(summarizeEchoHistory(gestations, requests));
    }
    const day = request.nextUrl.searchParams.get("date");
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NextResponse.json({error:"Date requise"}, {status:400});
    const start = new Date(day+"T00:00:00.000Z");
    if (!Number.isFinite(start.getTime()) || start.toISOString().slice(0,10)!==day) return NextResponse.json({error:"Date invalide"}, {status:400});
    const end = addDays(start,1);
    const range = {gte:start,lt:end};
    const animal = {select:{id:true,nutrav:true,nobovi:true,reproductionEtatManuel:true,reproductionEtatModifieAt:true}};
    const [gestations, requests] = await Promise.all([
      prisma.gestation.findMany({where:{dateEcho:range,resultatEcho:{in:["PLEINE","VIDE"]}},select:{id:true,dateEcho:true,resultatEcho:true,joursGestation:true,observationEcho:true,saillie:{select:{id:true,animal,taureau:{select:{id:true,nopere:true,nupere:true}}}}}}),
      prisma.demandeEchographie.findMany({where:{etat:"REALISEE",clotureeAt:range},select:{id:true,clotureeAt:true,saillieId:true,observation:true,animal}})
    ]);
    const rows = buildEchoRecap(gestations, requests.filter(isStandaloneEchoInRecap));
    const actions = await prisma.evenementSanitaire.findMany({where:{animalId:{in:rows.map(r=>r.animalId)},description:"Action à prévoir — séance du "+day},select:{animalId:true,type:true,date:true,resolu:true}});
    return NextResponse.json(rows.map(r=>({...r,actions:actions.filter(a=>a.animalId===r.animalId).map(a=>a.type+" ("+a.date.toISOString().slice(0,10)+(a.resolu?", réalisée":"")+")").join(" · ")})));
  } catch(err) {
    console.error("GET /api/echographies",err);
    return NextResponse.json({error:"Impossible de charger le récapitulatif"}, {status:500});
  }
}

export async function PATCH(request: NextRequest) {
 try {
  const {id,animalId,date,remarque,resultat,joursGestation,taureauId}=await request.json();
  if(resultat!==undefined && !["PLEINE","VIDE"].includes(resultat))return NextResponse.json({error:"Résultat invalide"},{status:400});
  if(resultat==="PLEINE" && (!Number.isInteger(joursGestation)||joursGestation<1||joursGestation>285))return NextResponse.json({error:"Durée de gestation invalide"},{status:400});
  if(typeof id!=="string"||typeof animalId!=="string"||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return NextResponse.json({error:"Correction invalide"},{status:400});
  const start=new Date(date+"T00:00:00.000Z");
  if(!Number.isFinite(start.getTime())||start.toISOString().slice(0,10)!==date)return NextResponse.json({error:"Date invalide"},{status:400});
  const range={gte:start,lt:addDays(start,1)};
  const result=await prisma.$transaction(async tx=>{
   const row=await tx.demandeEchographie.findFirst({where:{id,animalId,etat:"REALISEE",clotureeAt:range},include:{animal:true}});
   if(!row|| (row.saillieId!==null && !(row.animal.reproductionEtatManuel==="ROUGE"&&row.animal.reproductionEtatModifieAt&&row.animal.reproductionEtatModifieAt>=start&&row.animal.reproductionEtatModifieAt<range.lt)))return false;
   if(await tx.gestation.findFirst({where:{saillie:{animalId},dateEcho:range}}))return false;
   const observation=typeof remarque==="string"?remarque.trim()||null:null;
   if(resultat==="PLEINE") {
    if(row.saillieId!==null || row.animal.sexbov!=="F")return false;
    if(taureauId!=null && (typeof taureauId!=="string" || !await tx.taureau.findUnique({where:{id:taureauId},select:{id:true}})))return false;
    if(await tx.gestation.findFirst({where:{saillie:{animalId},etat:"VERT",velage:null}}))return false;
    const saillie=await tx.saillie.create({data:{animalId,date:addDays(start,-joursGestation),type:"NATURELLE",estimation:true,taureauId:taureauId??null}});
    const gestation=await tx.gestation.create({data:{saillieId:saillie.id,etat:"VERT",dateEcho:start,resultatEcho:"PLEINE",joursGestation,dateVelagePrevue:addDays(start,DUREE_GESTATION-joursGestation),observationEcho:observation}});
    await tx.demandeEchographie.update({where:{id},data:{observation,saillieId:saillie.id}});
    await tx.animal.update({where:{id:animalId},data:{reproductionEtatManuel:null,reproductionEtatPrecedent:null,reproductionEtatModifieAt:null}});
    await tx.actionLog.create({data:{type:"CORRECT_ECHOGRAPHIE",description:"Correction échographie positive sans saillie connue",revertData:JSON.stringify([{op:"update",model:"demandeEchographie",where:{id},data:{observation:row.observation,saillieId:null}},{op:"delete",model:"gestation",id:gestation.id},{op:"delete",model:"saillie",id:saillie.id},{op:"update",model:"animal",where:{id:animalId},data:{reproductionEtatManuel:row.animal.reproductionEtatManuel,reproductionEtatPrecedent:row.animal.reproductionEtatPrecedent,reproductionEtatModifieAt:row.animal.reproductionEtatModifieAt}}])}});
    return true;
   }
   await tx.demandeEchographie.update({where:{id},data:{observation}});
   await tx.actionLog.create({data:{type:"CORRECT_ECHOGRAPHIE",description:"Correction observation échographie négative",revertData:JSON.stringify([{op:"update",model:"demandeEchographie",where:{id},data:{observation:row.observation}}])}});
   return true;
  });
  return result?NextResponse.json({ok:true}):NextResponse.json({error:"Échographie non modifiable ou résultat déjà associé"}, {status:409});
 }catch{return NextResponse.json({error:"Correction impossible"},{status:500});}
}
