import { WeighingIcon } from "@/components/CesamActionIcons";
import CalvingIcon from "@/components/CalvingIcon";
import AlerteVaccinale from "@/app/components/AlerteVaccinale";
import AccueilV4Live, {type Task} from "@/app/components/AccueilV4Live";
import VaccinsAccueil from "@/app/components/VaccinsAccueil";
import { getGestationCalendar } from "@/lib/gestation-calendar";
import { ANIMAL_POST_IT_PREFIX } from "@/lib/animal-post-it";
import { chargerGrilleVaccinale } from "@/lib/vaccine-grid-data";
import { extraireActionsPrevues } from "@/lib/vaccine-grid";
import { correspondFocusVaccin, echeanceDateeVaccin,lienFocusVaccin } from "@/lib/vaccine-home-focus.mjs";
import { cleEcheance } from "@/lib/vaccine-agenda-decisions";
import { ecartJoursVaccin,jourVaccinAccueil,type ActionVaccinAccueil } from "@/lib/vaccine-home-summary";
import { getReproductionListData } from "@/lib/reproduction-list-data";
import { isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";
import { plannedMedicationName } from "@/lib/planned-action-medication";
import { ECHO_ACTION_CATEGORY } from "@/lib/echo-session-extras";
import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import BackButton from "@/app/components/BackButton";
export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { differenceInDays, addDays } from "date-fns";
import {
  getEtatGestation,
  getVaccinsManquants,
  VELAGE_IMMINENT_COLORS,
  type EtatGestation,
} from "@/lib/utils";
import Link from "next/link";
import { CowHeadIcon } from "@/components/TroupeauIcons";
import Collapsible from "@/app/components/Collapsible";
import ChecklistSection, {
  type ChecklistItem,
} from "@/app/components/ChecklistSection";
import AccueilQuickActions from "@/app/components/AccueilQuickActions";
import HomeActiveWeighingNews from "@/app/components/HomeActiveWeighingNews";
import { obtenirLotBouclesActif } from "@/lib/lot-boucles";
import { animauxABouclerWhere } from "@/lib/identification-a-boucler";
import { syncAutomaticEchoRequests } from "@/lib/echo-requests";
import AccueilTodoSection, { type AccueilTodoGroup } from "@/app/components/AccueilTodoSection";
import NotesTerrain from "@/app/components/NotesTerrain";
import PrintSectionButton from "@/app/components/PrintSectionButton";
import AutoPrint from "@/app/components/AutoPrint";
import ActiveHeatAction from "@/app/components/ActiveHeatAction";
import { getActiveHeat } from "@/lib/active-heat-action";
import HomeHeatReturnReminders from "@/app/components/HomeHeatReturnReminders";
import { getHeatReturnReminder } from "@/lib/heat-return-monitoring";
import { parseReproductionRules } from "@/lib/reproduction-rules";
import { getWeaningDryOffCandidates } from "@/lib/weaning-dry-off-data";
import WeaningDryOffPanel from "@/app/components/WeaningDryOffPanel";
import { neverWeighedAnimalWhere, shouldShowActiveWeighingNews } from "@/lib/weighing-news";
import { getRappelsVelage } from "@/lib/gestation-calendar";
import RappelsVelage from "@/app/components/RappelsVelage";
import {
  Wifi,
  AlertTriangle,
  Syringe,
  RefreshCw,
  Tag,
  Activity,
  HeartHandshake,
} from "lucide-react";

async function getDashboardData(v4=false) {
  // Principal already synchronizes its scheduled echo requests on opening the home screen.
  await syncAutomaticEchoRequests();
  const now = new Date();
  const sevenDaysLater = addDays(now, 7);
  const thirtyDaysLater = addDays(now, 30);
  const ninetyDaysLater = addDays(now, 90);
  const twentyOneDaysLater = addDays(now, 21);
  const [
    vachesActives,
    capteurs,
    vachesAvecSaillies,
    veauxPourVaccins,
    interventionsSanitairesUrgentes,
    velagesSemaine,
    velagesPrevus,
    vaccinationPreVelage,
    bolusPreVelage,
    veauxABouclerList,
    genissesArapatrier,
    vachesACapteur,
    nbVaches,
    nbGenissesBabies,
    nbGenissesMoyennes,
    nbGenissesGrandes,
    nbMales,
    activeHeatCandidates,
    reproductionConfig,
    weaningDryOff,
    activeWeighingSession,
    neverWeighedCount,
  ] = await Promise.all([
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: false } }),
    prisma.capteurVelage.findMany({ orderBy: { numero: "asc" } }),
    prisma.animal.findMany({
      where: { statut: "ACTIF", sexbov: "F", estGenisse: false },
      include: {
        saillies: {
          orderBy: { date: "desc" },
          take: 1,
          include: { gestation: true },
        },
        velagesVache: { orderBy: { date: "desc" }, take: 1 },
      },
    }),
    prisma.animal.findMany({
      where: { statut: "ACTIF", danais: { gte: addDays(now, -730) } },
      include: { vaccinations: { select: { vaccin: true, date: true } } },
    }),
    prisma.evenementSanitaire.findMany({
      where: { resolu: false, ...(v4?{animal:{statut:"ACTIF"}}:{}) },
      orderBy: { date: "desc" },
      select: {
        id: true,
        type: true,
        categorie: true,
        date: true,
        animal: { select: { nutrav: true } },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, -14), lte: sevenDaysLater },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, -14), lte: thirtyDaysLater },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: twentyOneDaysLater, lte: ninetyDaysLater },
      },
    }),
    prisma.gestation.count({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: twentyOneDaysLater, lte: addDays(now, 45) },
      },
    }),
    prisma.animal.findMany({
      where: animauxABouclerWhere(now),
      select: {
        nutrav: true,
        nobovi: true,
        danais: true,
        velageVeau: {
          select: { vache: { select: { nutrav: true, nobovi: true } } },
        },
      },
      orderBy: { danais: "asc" },
    }),
    prisma.gestation.findMany({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, 30), lte: ninetyDaysLater },
        saillie: {
          animal: { statut: "ACTIF", velagesVache: { none: {} } },
        },
      },
      select: {
        dateVelagePrevue: true,
        saillie: { select: { animal: { select: { nutrav: true, nobovi: true } } } },
      },
      orderBy: { dateVelagePrevue: "asc" },
    }),
    prisma.gestation.findMany({
      where: {
        etat: { in: ["VERT", "ROSE"] },
        dateVelagePrevue: { gte: addDays(now, -14), lte: addDays(now, 23) },
      },
      select: {
        dateVelagePrevue: true,
        saillie: { select: { animal: { select: { nutrav: true, nobovi: true } } } },
      },
      orderBy: { dateVelagePrevue: "asc" },
    }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: false } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: true, danais: { gte: addDays(now, -365) } } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: true, danais: { gte: addDays(now, -730), lt: addDays(now, -365) } } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "F", estGenisse: true, danais: { gte: addDays(now, -1095), lt: addDays(now, -730) } } }),
    prisma.animal.count({ where: { statut: "ACTIF", sexbov: "M" } }),
    prisma.animal.findMany({
      where: {
        statut: "ACTIF",
        sexbov: "F",
        chaleurs: { some: {} },
      },
      select: {
        id: true,
        nutrav: true,
        nobovi: true,
        reproductionEtatManuel: true,
        reproductionEtatModifieAt: true,
        chaleurs: {
          orderBy: { date: "desc" },
          take: 1,
          select: { id: true, date: true },
        },
        saillies: {
          select: {
            date: true,
            createdAt: true,
            gestation: { select: { etat: true } },
          },
        },
        velagesVache: {
          orderBy: { date: "desc" },
          take: 1,
          select: { date: true },
        },
      },
    }),
    prisma.exploitationConfig.findUnique({
      where: { id: "singleton" },
      select: { reproductionRulesJson: true, reproReposObjectifJours: true },
    }).catch(() => null),
    getWeaningDryOffCandidates(now),
    prisma.weighingSession.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { startedAt: "desc" },
      select: { id: true, startedAt: true, status: true, _count: { select: { pesees: true } } },
    }),
    prisma.animal.count({ where: neverWeighedAnimalWhere(now) }),
  ]);

  const reproductionRules = parseReproductionRules(reproductionConfig?.reproductionRulesJson);
  const activeHeats = activeHeatCandidates
    .map((animal) => ({
      animal,
      heat: getActiveHeat(animal.chaleurs, animal.saillies, now),
    }))
    .filter((item): item is typeof item & { heat: { date: Date } } => item.heat !== null)
    .sort((a, b) => b.heat.date.getTime() - a.heat.date.getTime());
  const heatReturnReminders = reproductionRules.heatReturnMonitoring.showOnHome
    ? activeHeatCandidates
      .map((animal) => ({
        animal,
        reminder: getHeatReturnReminder(
          animal.chaleurs,
          animal.saillies,
          animal.velagesVache[0]?.date ?? null,
          reproductionRules.heatReturnMonitoring,
          now,
          ["VERT", "ROSE"].includes(effectiveManualReproduction(animal.reproductionEtatManuel, animal.reproductionEtatModifieAt, animal.velagesVache[0]?.date ?? null) ?? "")
        ),
      }))
      .filter((item): item is typeof item & { reminder: NonNullable<typeof item.reminder> } => item.reminder !== null)
      .sort((left, right) => right.reminder.heat.date.getTime() - left.reminder.heat.date.getTime())
    : [];

  let vachesPleine = 0;
  let aEchographier = 0;
  let vachesVidesEnRetard = 0;
  const motherReproductionStatuses: Record<string, EtatGestation> = {};

  for (const vache of vachesAvecSaillies) {
    const derniereSaillie = vache.saillies[0]?.date ?? null;
    const gestation = vache.saillies[0]?.gestation ?? null;
    const dateVelagePrevue = gestation?.dateVelagePrevue ?? null;
    const etatGestation = gestation?.etat ?? null;
    const dernierVelage = vache.velagesVache[0]?.date ?? null;

    const etat = getEtatGestation(
      derniereSaillie,
      etatGestation,
      dateVelagePrevue,
      dernierVelage,
      false,
      reproductionConfig?.reproReposObjectifJours ?? 60
    );
    const effective = effectiveManualReproduction(vache.reproductionEtatManuel as EtatGestation | null, vache.reproductionEtatModifieAt, dernierVelage) ?? etat;
    motherReproductionStatuses[vache.id] = effective;

    if (effective === "VERT" || effective === "ROSE") vachesPleine++;
    if (vache.aEchographier) aEchographier++;
    if (effective === "ROUGE") vachesVidesEnRetard++;
  }

  let veauxAVacciner = 0;
  for (const animal of veauxPourVaccins) {
    const ageJours = differenceInDays(now, animal.danais);
    if (ageJours <= 365 * 2) {
      const vaccinsManquants = getVaccinsManquants(
        animal.danais,
        animal.vaccinations.map((v) => ({ vaccin: v.vaccin, date: v.date }))
      );
      if (vaccinsManquants.length > 0) veauxAVacciner++;
    }
  }

  // Statistiques mortalité de l'année en cours (dans le Promise.all au dessus idéalement, ici isolé pour lisibilité)
  const debutAnnee = new Date(`${now.getFullYear()}-01-01`);
  const mortsAnnee = await prisma.sortie.findMany({
    where: { type: "MORT", date: { gte: debutAnnee } },
    select: { causeMortalite: true },
  });
  const mortsCount = mortsAnnee.length;
  const causeMapMort = new Map<string, number>();
  for (const m of mortsAnnee) {
    if (m.causeMortalite) {
      causeMapMort.set(m.causeMortalite, (causeMapMort.get(m.causeMortalite) ?? 0) + 1);
    }
  }
  const mortsParCause = [...causeMapMort.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cause, count]) => ({
      cause,
      count,
      pct: mortsCount > 0 ? Math.round((count / mortsCount) * 100) : 0,
    }));
  const mortsAnneeSansProbleme = mortsAnnee.filter((m) => !m.causeMortalite).length;
  const totalTroupeauActif = nbVaches + nbGenissesBabies + nbGenissesMoyennes + nbGenissesGrandes + nbMales;
  const tauxMortaliteAnnee =
    (totalTroupeauActif + mortsCount) > 0
      ? Math.round((mortsCount / (totalTroupeauActif + mortsCount)) * 100)
      : 0;

  const pctPleine =
    vachesActives > 0 ? Math.round((vachesPleine / vachesActives) * 100) : 0;

  const bouclageItems: ChecklistItem[] = veauxABouclerList.map((a) => {
    const ageJours = differenceInDays(now, a.danais);
    const mere = a.velageVeau?.vache;
    return {
      nutrav: a.nutrav,
      nom: a.nobovi ?? null,
      ageLabel: `${ageJours} j`,
      extra: mere
        ? `Mère: ${mere.nutrav}${mere.nobovi ? " " + mere.nobovi : ""}`
        : undefined,
      isUrgent: ageJours >= 15,
      apiField: "boucleFaite",
    };
  });

  const evenementsSanitairesUrgents = interventionsSanitairesUrgentes.length;

  return {
    vachesActives,
    capteurs,
    vachesPleine,
    pctPleine,
    aEchographier,
    veauxAVacciner,
    velagesPrevus,
    velagesSemaine,
    vachesVidesEnRetard,
    evenementsSanitairesUrgents,
    interventionsSanitairesUrgentes,
    vaccinationPreVelage,
    bolusPreVelage,
    bouclageItems,
    weaningDryOff,
    motherReproductionStatuses,
    genissesArapatrier,
    vachesACapteur,
    nbVaches,
    nbGenissesBabies,
    nbGenissesMoyennes,
    nbGenissesGrandes,
    nbMales,
    mortsCount,
    mortsParCause,
    mortsAnneeSansProbleme,
    tauxMortaliteAnnee,
    activeHeats,
    heatReturnReminders,
    activeWeighingSession,
    neverWeighedCount,
  };
}

async function getNotesTerrain() {
  try {
    return await prisma.noteTerrain.findMany({
      where: { traitee: false },
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return [];
  }
}

async function VersionV4({ data, notesTerrain, lotBoucles }: {
  data: Awaited<ReturnType<typeof getDashboardData>>;
  notesTerrain: Awaited<ReturnType<typeof getNotesTerrain>>;
  lotBoucles: Awaited<ReturnType<typeof obtenirLotBouclesActif>>;
}) {
  const now = new Date();
  const todayIso = jourVaccinAccueil(now);
  const dayOf = (d: Date | string) => ecartJoursVaccin(new Date(d), todayIso);
  const tasks: Task[] = [];
  const [calendrier, { grille, alertesVaccinales }, reproduction] = await Promise.all([
    getGestationCalendar(), chargerGrilleVaccinale(), getReproductionListData(false),
  ]);
  const rappels = await getRappelsVelage(now, calendrier);
  const capteurs = new Set(data.capteurs.filter(c => c.actif).map(c => c.animalNutrav));
  const animalHref = (nutrav:string) => "/troupeau/" + encodeURIComponent(nutrav);
  const dateLabel = (d: Date) => new Intl.DateTimeFormat("fr-FR", {day:"numeric",month:"short",timeZone:"Europe/Paris"}).format(d);
  for (const v of calendrier) {
    const j = dayOf(v.dateVelagePrevue);
    if (j > 13) continue;
    const recap = j < 0 ? "Terme dépassé de " + (-j) + " j" : j === 0 ? "Terme aujourd’hui" : "Terme dans " + j + " j";
    tasks.push({id:"v-"+v.id,kind:"velage",title:v.nutrav+(v.nobovi?" · "+v.nobovi:""),subtitle:recap,count:1,day:Math.max(0,j),unit:"vache",detail:dateLabel(v.dateVelagePrevue)+" · "+(capteurs.has(v.nutrav)?"Capteur posé":"Sans capteur"),animals:[v.nutrav],late:j<0,href:"/velage?nouveau=1&mere="+encodeURIComponent(v.nutrav)+"&returnTo=%2Faccueil-v4",action:"Déclarer un vêlage"});
  }
  // La même grille et les mêmes protocoles que le tableau vaccinal de Principal.
  const actions = extraireActionsPrevues(grille);
  const vaccinsAccueil: ActionVaccinAccueil[] = [];
  const vaccinsDuJour:{nutrav:string;cle:string;vaccin:string}[]=[];
  const vaccineGroups = new Map<string, {title:string;subtitle:string;day:number;late:boolean;animals:Set<string>;members:{nutrav:string;cle:string}[];detail:string}>();
  for (const a of actions) {
    const rappel = a.typeEtape === "ENTRETIEN" || /\b(?:rappel|primo\s*2)\b/i.test(a.etapeLabel);
    const debut = dayOf(a.dateMin);
    const fin = dayOf(a.dateMax);
    const cle = cleEcheance({...a,dateMin:a.dateMin.toISOString(),dateMax:a.dateMax.toISOString(),dateVelageReference:a.dateVelageReference?.toISOString()??null});
    vaccinsAccueil.push({cle,animalId:a.animalId,vaccin:a.medicamentNom,rappel,debut,fin,sansDateLimite:a.sansDateLimite});
    const actionFocus={vaccin:a.medicamentNom,rappel,debut,fin,sansDateLimite:a.sansDateLimite,lieVelage:!!a.dateVelageReference};
    if(correspondFocusVaccin(actionFocus,{type:"aujourdhui"}))vaccinsDuJour.push({nutrav:a.nutrav,cle,vaccin:a.medicamentNom});
    const echeance = echeanceDateeVaccin(actionFocus);
    if (!echeance) continue;
    const {jour:day,retard:late,libelle:subtitle} = echeance;
    const key = JSON.stringify([a.medicamentNom,subtitle,day]);
    const g = vaccineGroups.get(key) ?? {title:a.medicamentNom,subtitle,day,late,animals:new Set<string>(),members:[] as {nutrav:string;cle:string}[],detail:late?"Vérifier le protocole et le tableau vaccinal; aucune administration n’est présumée.":"Échéance issue du protocole vaccinal enregistré."};
    g.animals.add(a.nutrav);
    g.members.push({nutrav:a.nutrav,cle});
    vaccineGroups.set(key,g);
  }
  for (const [id,g] of vaccineGroups) {
    tasks.push({id:"vaccin-"+id,kind:"vaccin",title:g.title,subtitle:g.subtitle,count:g.animals.size,day:g.day,unit:g.animals.size===1?"animal":"animaux",detail:g.detail,animals:[...g.animals].sort(),members:g.members,late:g.late,href:lienFocusVaccin({type:"jour",vaccin:g.title,jour:g.day,libelle:g.subtitle}),action:"Voir le tableau vaccinal"});
  }

  // Les actions explicitement planifiées possèdent une date d’échéance. Les
  // observations non résolues gardent leur statut de suivi sans inventer une date.
  const soins = data.interventionsSanitairesUrgentes.filter(isPlannedEchoAction);
  // One card per action/day, but never combine two planned administrations for the same animal.
  const lotsSoins = new Map<string, Array<typeof soins>>();
  for (const soin of [...soins].sort((a,b)=>a.date.getTime()-b.date.getTime())) {
    const j=dayOf(soin.date); if(j>13)continue;
    const day=Math.max(0,j);
    const key=JSON.stringify([plannedMedicationName(soin.type),day]);
    const lots=lotsSoins.get(key)??[];
    let lot=lots.find(l=>l.length<200&&!l.some(e=>e.animal.nutrav===soin.animal.nutrav));
    if(!lot){lot=[];lots.push(lot);lotsSoins.set(key,lots)}
    lot.push(soin);
  }
  for(const lots of lotsSoins.values())for(const lot of lots){
    const first=lot[0],j=dayOf(first.date),day=Math.max(0,j);
    const animals=lot.map(e=>e.animal.nutrav);
    const dates=[...new Set(lot.map(e=>dateLabel(e.date)))];
    const label=dates.length===1?dates[0]:dates[0]+" – "+dates[dates.length-1];
    const enRetard=lot.filter(e=>dayOf(e.date)<0).length;
    const recap=enRetard>0&&enRetard<lot.length?`${enRetard} en retard · ${lot.length-enRetard} aujourd’hui`:(enRetard>0?"En retard · ":"")+label;
    const revoir=plannedMedicationName(first.type)==="a reverifier";
    const href=revoir?"/reproduction?action=echos&cibles="+encodeURIComponent(animals.join(","))+"&returnTo=%2Faccueil-v4":"/sanitaire/traitement-planifie?actions="+encodeURIComponent(lot.map(e=>e.id).join(","))+"&returnTo=%2Faccueil-v4";
    tasks.push({id:"soin-"+first.id,kind:"soin",title:plannedMedicationName(first.type)==="metrabol"?"Métrabol à prévoir":first.type,subtitle:(animals.length===1?animals[0]+" · ":"")+recap,count:animals.length,unit:animals.length===1?"animal":"animaux",day,detail:"Échéance enregistrée dans Césame.",animals,late:j<0,href,action:revoir?"Ouvrir l’échographie":"Préparer le soin"});
  }
  const autresSoins=data.interventionsSanitairesUrgentes.filter(i=>!isPlannedEchoAction(i));
  if(autresSoins.length) tasks.push({id:"suivi-sante",kind:"soin",title:"Autres suivis sanitaires",subtitle:"Événements non résolus",count:autresSoins.length,unit:"suivis",day:null,detail:"Les événements non résolus sont à consulter dans le module sanitaire.",animals:[],href:"/sanitaire",action:"Ouvrir le suivi sanitaire"});
  if (data.bolusPreVelage>0) tasks.push({id:"bolus",kind:"soin",title:"Bolus / Métrabol pré-vêlage",subtitle:"À vérifier",count:data.bolusPreVelage,unit:"vaches",day:null,detail:"Suivi avant vêlage selon les règles de Césame.",animals:[],href:"/sanitaire"});
  const capteursManquants=data.vachesACapteur.filter(g=>!capteurs.has(g.saillie.animal.nutrav));
  if(capteursManquants.length)tasks.push({id:"capteurs",kind:"capteur",title:"Capteurs à poser",subtitle:"Vêlages à surveiller",count:capteursManquants.length,unit:"vaches",day:null,detail:"Vaches aux termes proches sans capteur actif.",animals:capteursManquants.map(g=>g.saillie.animal.nutrav),href:"/velage"});
  const identifications=new Map<number,string[]>();
  for(const a of data.bouclageItems){
    const age=Number.parseInt(a.ageLabel,10);
    if(!Number.isFinite(age))continue;
    const day=Math.max(0,15-age);
    if(day>13)continue;
    const list=identifications.get(day)??[];
    list.push(a.nutrav);identifications.set(day,list);
  }
  for(const [day,animals] of identifications)tasks.push({id:"id-"+day,kind:"identification",title:"Bouclage",subtitle:day===0?"Seuil atteint":"Seuil de 15 jours",count:animals.length,day,unit:"veaux",detail:"Veaux non bouclés · seuil opérationnel de Césame : 15 jours.",animals,href:"/troupeau/identification"});
  const sevrages=new Map<number,string[]>();
  for(const c of data.weaningDryOff.candidates){
    if(c.recentlyWeaned||!c.needsWeaning)continue;
    const day=Math.max(0,dayOf(c.thresholdDate));
    if(day>13)continue;
    const list=sevrages.get(day)??[];
    list.push(c.calf.nutrav);sevrages.set(day,list);
  }
  for(const [day,animals] of sevrages)tasks.push({id:"sevr-"+day,kind:"sevrage",title:"Sevrage",subtitle:day===0?"Veaux au seuil configuré":"Seuil prévu",count:animals.length,day,unit:"veaux",detail:"Ouvrir le suivi sevrage et tarissement : âge et mères repris de Césame.",animals,href:"/troupeau/sevrage"});
  const echoCows=reproduction.vaches.filter(v=>v.aEchographier);
  if(echoCows.length)tasks.push({id:"echo",kind:"echo",title:"Échographies à faire",subtitle:"Ouvrir la séance",count:echoCows.length,unit:"vaches",day:null,detail:"Liste des demandes de la reproduction.",animals:echoCows.map(v=>v.nutrav),href:"/reproduction?filtre=JAUNE&action=echos&returnTo=%2Faccueil-v4",action:"Démarrer la séance"});
  if(data.vachesVidesEnRetard>0)tasks.push({id:"retard-repro",kind:"repro",title:"Vaches vides en retard",subtitle:"Reproduction",count:data.vachesVidesEnRetard,unit:"vaches",day:null,detail:"Suivi de reproduction selon les règles de l’exploitation.",animals:[],href:"/reproduction?filtre=ROUGE"});
  if(data.genissesArapatrier.length)tasks.push({id:"genisses",kind:"autre",title:"Génisses à rapatrier",subtitle:"Primipares",count:data.genissesArapatrier.length,unit:"génisses",day:null,detail:"Surveillance renforcée avant le vêlage.",animals:data.genissesArapatrier.map(g=>g.saillie.animal.nutrav),href:"/velage"});
  if(data.neverWeighedCount)tasks.push({id:"pesees-jamais",kind:"autre",title:"Veaux jamais pesés",subtitle:"Animaux de 10 mois ou plus",count:data.neverWeighedCount,unit:"animaux",day:null,detail:"Ouvrir la liste de suivi des pesées.",animals:[],href:"/troupeau/pesee/jamais-peses"});
  const heat = (data.activeHeats.length||data.heatReturnReminders.length)?<>
    {data.activeHeats.map(({animal,heat})=><ActiveHeatAction key={animal.id} animalId={animal.id} animalLabel={animal.nutrav+(animal.nobovi?" · "+animal.nobovi:"")} observedAt={heat.date.toISOString()} variant="home" compact/>)}
    <HomeHeatReturnReminders compact reminders={data.heatReturnReminders.map(({animal,reminder})=>({heatId:reminder.heat.id,animalId:animal.id,animalNumber:animal.nutrav,animalName:animal.nobovi,heatDate:reminder.heat.date.toISOString(),day:reminder.day,hasBreedingAfterHeat:reminder.hasBreedingAfterHeat}))}/>
  </>:null;
  const session=data.activeWeighingSession;
  const weighing=session&&shouldShowActiveWeighingNews({status:session.status,weightCount:session._count.pesees})?<HomeActiveWeighingNews session={{id:session.id,startedAt:session.startedAt.toISOString(),weightCount:session._count.pesees}}/>:null;
  const notes=notesTerrain.filter(n=>!n.id.startsWith(ANIMAL_POST_IT_PREFIX));
  const followUp=<div className="space-y-3">
    {lotBoucles&&lotBoucles.prochainIndex>=Math.ceil(lotBoucles.quantite*.75)&&<p className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">{lotBoucles.prochainIndex>=lotBoucles.quantite?"Lot de boucles épuisé":"Le lot de boucles arrive bientôt à sa fin"}.</p>}
    {notes.length>0&&<NotesTerrain initialNotes={notes.map(n=>({...n,createdAt:n.createdAt.toISOString()}))}/>}
    {data.weaningDryOff.candidates.length>0&&<WeaningDryOffPanel initialCandidates={data.weaningDryOff.candidates} thresholdMonths={data.weaningDryOff.thresholdMonths} motherReproductionStatuses={data.motherReproductionStatuses} compact/>}
    <div className="grid grid-cols-2 gap-2 text-sm">
      <Link href="/troupeau" className="rounded-lg bg-green-50 p-3"><strong>{data.vachesActives}</strong> vaches actives</Link>
      <Link href="/reproduction" className="rounded-lg bg-green-50 p-3"><strong>{data.pctPleine}%</strong> gestantes</Link>
      <Link href="/velage" className="rounded-lg bg-rose-50 p-3"><strong>{calendrier.filter(v=>dayOf(v.dateVelagePrevue)<=30).length}</strong> vêlages sous 30 j</Link>
      <Link href="/troupeau/pesee" className="rounded-lg bg-amber-50 p-3">Démarrer une pesée</Link>
    </div>
    <Link href="/?vue=classique" className="text-sm underline">Retrouver l’ancien accueil</Link>
  </div>;
  return <AccueilV4Live alerteVaccinale={<AlerteVaccinale alertes={alertesVaccinales}/>} tasks={tasks} todayIso={todayIso} identificationTotal={data.bouclageItems.length} vaccinsDuJour={vaccinsDuJour} heat={heat} heatObserved={data.activeHeats.length} heatReturns={data.heatReturnReminders.length} reminders={rappels.length?<RappelsVelage rappels={rappels}/>:null} weighing={weighing} vaccines={<VaccinsAccueil actions={vaccinsAccueil} aujourdHui={todayIso} lireDecisions={true} lienDirect/>} followUp={followUp}/>;
}

interface PageProps {
  searchParams: Promise<{ imprimer?: string; vue?:string }>;
}

export default async function Dashboard({ searchParams }: PageProps) {
  const { imprimer,vue } = await searchParams;
  const printMode = Boolean(imprimer);
  const v4=vue!=="classique"&&!printMode;
  const [data, notesTerrain, lotBoucles, rappelsVelage] = await Promise.all([
    getDashboardData(v4),
    getNotesTerrain(),
    v4?prisma.lotBoucles.findFirst({where:{actif:true},orderBy:{createdAt:"asc"}}):obtenirLotBouclesActif(),
    v4?Promise.resolve([]):getRappelsVelage(new Date()),
  ]);
  if(v4)return <VersionV4 data={data} notesTerrain={notesTerrain} lotBoucles={lotBoucles}/>;
  const capteursActifs = data.capteurs.filter((c) => c.actif);
  const capteursActifsNutravs = new Set(capteursActifs.map((c) => c.animalNutrav).filter(Boolean));
  const weaningThresholdNews = data.weaningDryOff.candidates.filter(
    (candidate) =>
      candidate.reachedThresholdToday && candidate.needsWeaning
  );
  const weaningDryOffNowCount = data.weaningDryOff.candidates.filter(
    (candidate) =>
      candidate.window === "NOW" && !candidate.recentlyWeaned
  ).length;
  const showActiveWeighingNews = shouldShowActiveWeighingNews(
    data.activeWeighingSession
      ? { status: data.activeWeighingSession.status, weightCount: data.activeWeighingSession._count.pesees }
      : null,
  );

  const vachesACapteurSansCapteur = data.vachesACapteur.filter(
    (g) => !capteursActifsNutravs.has(g.saillie.animal.nutrav)
  );

  const hasRepro =
    data.vachesVidesEnRetard > 0 ||
    data.aEchographier > 0 ||
    data.velagesSemaine > 0 ||
    data.activeHeats.length > 0 ||
    data.heatReturnReminders.length > 0 ||
    data.genissesArapatrier.length > 0 ||
    vachesACapteurSansCapteur.length > 0;

  const hasSante =
    data.evenementsSanitairesUrgents > 0 ||
    data.bolusPreVelage > 0;

  const annee = new Date().getFullYear();

  const sectionReproVelage = hasRepro ? (
    <div data-layout-section="accueil-reproduction-velage" data-layout-label="Reproduction & Vêlage" className="bg-white rounded-xl shadow p-4">
      <h3 className="font-semibold text-gray-800 mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalvingIcon size={18} className="text-pink-500" />
          Reproduction &amp; Vêlage
        </div>
        {!printMode && <PrintSectionButton printKey="repro-velage" />}
      </h3>
      <div className="mb-3">
      </div>
      <div className="space-y-2">
        {data.vachesVidesEnRetard > 0 && (
          <Link
            href="/reproduction?filtre=ROUGE"
            className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200"
          >
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-red-600" />
              <span className="text-sm font-medium text-red-800">Vaches vides en retard</span>
            </div>
            <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full">
              {data.vachesVidesEnRetard}
            </span>
          </Link>
        )}
        {data.aEchographier > 0 && (
          <Link
            href="/reproduction"
            className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-200"
          >
            <div className="flex items-center gap-2">
              <RefreshCw size={16} className="text-yellow-600" />
              <span className="text-sm font-medium text-yellow-800">Vaches à échographier</span>
            </div>
            <span className="bg-yellow-400 text-black text-xs font-bold px-2 py-1 rounded-full">
              {data.aEchographier}
            </span>
          </Link>
        )}
        {data.velagesSemaine > 0 && (
          <Link
            href="/velage"
            className={`flex items-center justify-between p-3 rounded-lg border ${VELAGE_IMMINENT_COLORS.surface} ${VELAGE_IMMINENT_COLORS.border}`}
          >
            <div className="flex items-center gap-2">
              <CalvingIcon size={16} className={VELAGE_IMMINENT_COLORS.text} />
              <span className={`text-sm font-medium ${VELAGE_IMMINENT_COLORS.text}`}>Vélages prévus cette semaine</span>
            </div>
            <span className={`${VELAGE_IMMINENT_COLORS.badge} text-xs font-bold px-2 py-1 rounded-full`}>
              {data.velagesSemaine}
            </span>
          </Link>
        )}
        {vachesACapteurSansCapteur.length > 0 && (
          <Link
            href="/velage"
            className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200"
          >
            <div className="flex items-center gap-2">
              <Wifi size={16} className="text-orange-600" />
              <div>
                <div className="text-sm font-medium text-orange-800">Poser capteur vélage</div>
                <div className="text-xs text-orange-600 mt-0.5">
                  {vachesACapteurSansCapteur.map((g) =>
                    g.saillie.animal.nobovi ?? g.saillie.animal.nutrav
                  ).join(", ")}
                </div>
              </div>
            </div>
            <span className="bg-orange-500 text-white text-xs font-bold px-2 py-1 rounded-full">
              {vachesACapteurSansCapteur.length}
            </span>
          </Link>
        )}
        {data.genissesArapatrier.length > 0 && (
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-600" />
                <span className="text-sm font-medium text-amber-800">Génisses à rapatrier à la ferme</span>
              </div>
              <span className="bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                {data.genissesArapatrier.length}
              </span>
            </div>
            <div className="space-y-1">
              {data.genissesArapatrier.map((g, i) => {
                const jours = g.dateVelagePrevue
                  ? differenceInDays(g.dateVelagePrevue, new Date())
                  : null;
                return (
                  <div key={i} className="flex items-center justify-between text-xs text-amber-700">
                    <Link href={`/troupeau/${g.saillie.animal.nutrav}`} className="font-mono bg-white border border-amber-200 px-1.5 py-0.5 rounded">
                      {g.saillie.animal.nutrav}
                    </Link>
                    <span>{g.saillie.animal.nobovi ?? <em className="opacity-50 not-italic">sans nom</em>}</span>
                    {jours !== null && (
                      <span className="font-semibold">J-{jours}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-amber-600 mt-2 italic">⚠️ Primipare — surveillance renforcée requise</p>
          </div>
        )}
      </div>
    </div>
  ) : null;

  const sectionSanteVaccins = hasSante ? (
    <div data-layout-section="accueil-sante-vaccins" data-layout-label="Santé & Vaccins" className="bg-white rounded-xl shadow p-4">
      <h3 className="font-semibold text-gray-800 mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={18} className="text-red-500" />
          Santé &amp; Vaccins
        </div>
        {!printMode && <PrintSectionButton printKey="sante-vaccins" />}
      </h3>
      <div className="space-y-2">
        {data.evenementsSanitairesUrgents > 0 && (
          <Link
            href="/sanitaire"
            className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200"
          >
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-red-600" />
              <span className="text-sm font-medium text-red-800">Interventions sanitaires urgentes</span>
            </div>
            <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full">
              {data.evenementsSanitairesUrgents}
            </span>
          </Link>
        )}
        {data.bolusPreVelage > 0 && (
          <Link
            href="/sanitaire"
            className="flex items-center justify-between p-3 bg-amber-50 rounded-lg border border-amber-200"
          >
            <div className="flex items-center gap-2">
              <Syringe size={16} className="text-amber-600" />
              <span className="text-sm font-medium text-amber-800">
                Bolus / Métrabol pré-vélage (J-45 à J-21)
              </span>
            </div>
            <span className="bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded-full">
              {data.bolusPreVelage}
            </span>
          </Link>
        )}
        <Link href="/sanitaire/vaccins" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm font-semibold text-green-900">
          <Syringe size={16} /> Ouvrir le tableau vaccinal
        </Link>
      </div>
    </div>
  ) : null;

  const sectionVeauxBoucler = (
    <ChecklistSection
      title="Veaux à boucler"
      icon={<Tag size={18} />}
      items={data.bouclageItems}
      actionLabel="Bouclé"
      color="orange"
      printKey={printMode ? undefined : "veaux-boucler"}
      printMode={printMode}
    />
  );

  const sectionStatsRapides = (
    <Collapsible title="Stats rapides" defaultOpen={true} printKey={printMode ? undefined : "stats-rapides"}>
      <div className="grid grid-cols-2 gap-3">
        <div className="text-center p-3 bg-green-50 rounded-lg">
          <div className="text-2xl font-bold text-green-700">{data.pctPleine}%</div>
          <div className="text-xs text-gray-600 mt-1">Vaches gestantes</div>
          <div className="text-xs text-gray-400">
            {data.vachesPleine} / {data.vachesActives}
          </div>
        </div>
        <div className={`text-center p-3 rounded-lg ${VELAGE_IMMINENT_COLORS.surface}`}>
          <div className={`text-2xl font-bold ${VELAGE_IMMINENT_COLORS.text}`}><CalvingIcon size={22} className="mr-1 inline-block" />{data.velagesPrevus}</div>
          <div className="text-xs text-gray-600 mt-1">Vélages prévus</div>
          <div className="text-xs text-gray-400">30 prochains jours</div>
        </div>
        <div className="text-center p-3 bg-yellow-50 rounded-lg">
          <div className="text-2xl font-bold text-yellow-600">{data.aEchographier}</div>
          <div className="text-xs text-gray-600 mt-1">À échographier</div>
          <div className="text-xs text-gray-400">Saillies 35-45j</div>
        </div>
        <Link href="/sanitaire/vaccins" className="rounded-lg bg-blue-50 p-3 text-center">
          <div className="text-sm font-bold text-blue-700">Tableau vaccinal</div>
          <div className="mt-1 text-xs text-gray-600">Faits et à faire par animal</div>
        </Link>
      </div>
    </Collapsible>
  );

  const sectionMortalite = (
    <Collapsible
      title={<span className="flex items-center gap-2">💀 Mortalité {annee}</span>}
      badge={data.mortsCount > 0 ? `${data.mortsCount} décès` : "0 décès"}
      badgeColor={data.mortsCount > 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"}
      defaultOpen={printMode}
      printKey={printMode ? undefined : "mortalite"}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <div className="text-2xl font-bold text-red-600">{data.mortsCount}</div>
            <div className="text-xs text-gray-600 mt-1">Décès cette année</div>
          </div>
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <div className="text-2xl font-bold text-red-600">{data.tauxMortaliteAnnee}%</div>
            <div className="text-xs text-gray-600 mt-1">Taux mortalité</div>
          </div>
        </div>
        {data.mortsParCause.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Répartition par cause</p>
            {data.mortsParCause.map((s) => (
              <div key={s.cause} className="flex items-center gap-3">
                <span className="text-xs text-gray-600 w-28 shrink-0 truncate">{s.cause}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                  <div className="bg-red-400 h-2 rounded-full" style={{ width: `${s.pct}%` }} />
                </div>
                <span className="text-xs font-semibold text-gray-700 w-10 text-right shrink-0">{s.pct}%</span>
                <span className="text-xs text-gray-400 shrink-0">×{s.count}</span>
              </div>
            ))}
          </div>
        )}
        {data.mortsAnneeSansProbleme > 0 && (
          <p className="text-xs text-gray-400 italic">
            + {data.mortsAnneeSansProbleme} mort{data.mortsAnneeSansProbleme > 1 ? "s" : ""} sans cause renseignée
          </p>
        )}
        {data.mortsCount === 0 && (
          <p className="text-sm text-gray-400 text-center py-2">Aucun décès enregistré cette année</p>
        )}
      </div>
    </Collapsible>
  );

  const sectionComposition = (
    <Collapsible
      title={
        <span className="flex items-center gap-2">
          <CowHeadIcon size={14} className="text-green-700" />
          Composition du troupeau
        </span>
      }
      count={data.nbVaches + data.nbGenissesBabies + data.nbGenissesMoyennes + data.nbGenissesGrandes + data.nbMales}
      defaultOpen={true}
      printKey={printMode ? undefined : "composition-troupeau"}
    >
      <div className="space-y-1.5">
        {([
          { label: "Vaches", count: data.nbVaches, color: "bg-green-100 text-green-700", href: "/troupeau?categorie=VACHE" },
          { label: "Génisses < 1 an", count: data.nbGenissesBabies, color: "bg-sky-100 text-sky-700", href: "/troupeau?categorie=VELLE" },
          { label: "Génisses 1–2 ans", count: data.nbGenissesMoyennes, color: "bg-indigo-100 text-indigo-700", href: "/troupeau?categorie=MOYENNE_GENISSE" },
          { label: "Génisses 2–3 ans", count: data.nbGenissesGrandes, color: "bg-purple-100 text-purple-700", href: "/troupeau?categorie=GRANDE_GENISSE" },
          { label: "Mâles", count: data.nbMales, color: "bg-gray-100 text-gray-600", href: "/troupeau?sexe=M" },
        ] as const).map(({ label, count, color, href }) => (
          <Link key={label} href={href} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
            <span className="text-sm text-gray-700">{label}</span>
            <span className={`text-sm font-bold px-2.5 py-0.5 rounded-full ${color}`}>{count}</span>
          </Link>
        ))}
      </div>
    </Collapsible>
  );

  const sectionCapteurs = (
    <Collapsible
      title={
        <span className="flex items-center gap-2">
          <Wifi size={14} className="text-green-700" />
          Capteurs vélage
        </span>
      }
      badge={capteursActifs.length === 0 ? "Aucun actif" : `${capteursActifs.length} actif${capteursActifs.length > 1 ? "s" : ""}`}
      badgeColor={capteursActifs.length > 0 ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}
      defaultOpen={printMode}
      printKey={printMode ? undefined : "capteurs-velage"}
    >
      <div className="grid grid-cols-2 gap-2">
        {data.capteurs.map((capteur) => (
          <div
            key={capteur.id}
            className={`p-3 rounded-lg border ${
              capteur.actif ? "bg-green-50 border-green-300" : "bg-gray-50 border-gray-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-700">Capteur {capteur.numero}</span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  capteur.actif ? "bg-green-500 text-white" : "bg-gray-400 text-white"
                }`}
              >
                {capteur.actif ? "ACTIF" : "LIBRE"}
              </span>
            </div>
            {capteur.actif && capteur.animalNom && (
              <div className="text-xs text-gray-600 mt-1">
                {capteur.animalNom} - {capteur.animalNutrav}
              </div>
            )}
            {capteur.actif && capteur.dateAttribution && (
              <div className="text-xs text-gray-400">
                Depuis le {new Date(capteur.dateAttribution).toLocaleDateString("fr-FR")}
              </div>
            )}
          </div>
        ))}
      </div>
    </Collapsible>
  );

  const todoGroups: AccueilTodoGroup[] = [];

  const identificationTotal = data.bouclageItems.length;
  const identificationEnRetard = data.bouclageItems.filter((item) => item.isUrgent).length;
  if (identificationTotal > 0) {
    const aFaireBientot = identificationTotal - identificationEnRetard;
    todoGroups.push({
      id: "identification",
      title: "Identification",
      total: identificationTotal,
      summary: identificationEnRetard > 0
        ? `${identificationEnRetard} en retard · ${aFaireBientot} à faire bientôt`
        : `${aFaireBientot} à faire bientôt`,
      priority: identificationEnRetard > 0 ? "urgent" : "soon",
      href: "/troupeau/identification",
    });
  }

  const santeTotal =
    data.evenementsSanitairesUrgents +
    data.bolusPreVelage;
  if (santeTotal > 0) {
    const suivisEcho = data.interventionsSanitairesUrgentes.filter((intervention) =>
      intervention.categorie===ECHO_ACTION_CATEGORY || ["Métrite", "Metrabol à prévoir", "Métrabole à prévoir", "Estrumate à prévoir", "À revérifier", "Bolus à prévoir"].includes(intervention.type)
    );
    const resumeSuivisEcho = [...new Set(suivisEcho.map(i=>i.type))]
      .map((type) => {
        const numeros = suivisEcho.filter((intervention) => intervention.type === type).map((intervention) => intervention.categorie===ECHO_ACTION_CATEGORY?`${intervention.animal.nutrav} (${intervention.date.toLocaleDateString("fr-FR",{day:"numeric",month:"numeric",timeZone:"Europe/Paris"})})`:intervention.animal.nutrav);
        return numeros.length > 0 ? `${type} : ${numeros.join(", ")}` : null;
      })
      .filter(Boolean)
      .join(" · ");
    const santeSummary = resumeSuivisEcho || (data.evenementsSanitairesUrgents > 0
      ? `${data.evenementsSanitairesUrgents} intervention${data.evenementsSanitairesUrgents > 1 ? "s" : ""} urgente${data.evenementsSanitairesUrgents > 1 ? "s" : ""}`
      : data.bolusPreVelage > 0
          ? `${data.bolusPreVelage} bolus pré-vêlage à prévoir`
          : "Ouvrir le suivi sanitaire");
    todoGroups.push({
      id: "sante",
      title: "Santé",
      total: santeTotal,
      summary: santeSummary,
      priority: data.evenementsSanitairesUrgents > 0 ? "urgent" : "soon",
      href: "/sanitaire",
    });
  }

  const reproductionTotal =
    data.vachesVidesEnRetard +
    data.aEchographier +
    data.genissesArapatrier.length +
    data.activeHeats.length +
    data.heatReturnReminders.length;
  if (reproductionTotal > 0) {
    const reproductionSummary = data.vachesVidesEnRetard > 0
      ? `${data.vachesVidesEnRetard} vache${data.vachesVidesEnRetard > 1 ? "s" : ""} vide${data.vachesVidesEnRetard > 1 ? "s" : ""} en retard`
      : data.aEchographier > 0
        ? `${data.aEchographier} échographie${data.aEchographier > 1 ? "s" : ""} à programmer`
        : data.genissesArapatrier.length > 0
          ? `${data.genissesArapatrier.length} génisse${data.genissesArapatrier.length > 1 ? "s" : ""} à rapatrier`
          : data.activeHeats.length > 0
            ? `${data.activeHeats.length} chaleur${data.activeHeats.length > 1 ? "s" : ""} observée${data.activeHeats.length > 1 ? "s" : ""} — saillie ou IA ?`
            : `${data.heatReturnReminders.length} retour${data.heatReturnReminders.length > 1 ? "s" : ""} en chaleur à surveiller`;
    todoGroups.push({
      id: "reproduction",
      title: "Reproduction",
      total: reproductionTotal,
      summary: reproductionSummary,
      priority: data.vachesVidesEnRetard > 0 ? "urgent" : "soon",
      href: "/reproduction",
    });
  }

  const joursDesVelages = data.vachesACapteur
    .map((gestation) => gestation.dateVelagePrevue
      ? differenceInDays(gestation.dateVelagePrevue, new Date())
      : null)
    .filter((jours): jours is number => jours !== null);
  const prochainVelageJours = joursDesVelages.length > 0 ? Math.min(...joursDesVelages) : null;
  if (data.velagesSemaine > 0) {
    const velageSummary = prochainVelageJours === null
      ? "Échéance à vérifier"
      : prochainVelageJours < 0
        ? `Terme dépassé de ${Math.abs(prochainVelageJours)} jour${Math.abs(prochainVelageJours) > 1 ? "s" : ""}`
        : prochainVelageJours === 0
          ? "Prochain terme aujourd’hui"
          : `Prochain terme dans ${prochainVelageJours} jour${prochainVelageJours > 1 ? "s" : ""}`;
    todoGroups.push({
      id: "velages",
      title: "Vêlages",
      total: data.velagesSemaine,
      summary: velageSummary,
      priority: prochainVelageJours !== null && prochainVelageJours <= 2 ? "urgent" : "soon",
      href: "/velage",
    });
  }

  if (printMode) {
    const sections: Record<string, React.ReactNode> = {
      "repro-velage": sectionReproVelage,
      "sante-vaccins": sectionSanteVaccins,
      "veaux-boucler": sectionVeauxBoucler,
      "stats-rapides": sectionStatsRapides,
      mortalite: sectionMortalite,
      "composition-troupeau": sectionComposition,
      "capteurs-velage": sectionCapteurs,
    };
    const section = sections[imprimer as string];

    return (
      <div className="p-4 max-w-2xl mx-auto space-y-4">
        <BackButton label="Retour" className="print:hidden inline-flex items-center gap-1 text-sm text-gray-500" iconSize={16} />
        {section ?? (
          <p className="text-sm text-gray-400">Rien à imprimer pour cette section.</p>
        )}
        <AutoPrint />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 md:max-w-3xl lg:max-w-4xl">
      <AccueilQuickActions />

      <Link
        href="/soutien"
        className="flex min-h-14 items-center gap-3 rounded-lg border-l-4 border-l-green-600 bg-white px-4 py-3 shadow-sm transition active:bg-green-50"
      >
        <HeartHandshake size={22} className="shrink-0 text-green-700" />
        <span className="min-w-0 flex-1">
          <strong className="block text-sm text-gray-900">Soutien &amp; ressources</strong>
          <span className="block text-xs text-gray-500">Écoute, aides et contacts utiles près de chez vous</span>
        </span>
        <span className="text-lg text-gray-300" aria-hidden="true">›</span>
      </Link>

      {lotBoucles && lotBoucles.prochainIndex >= Math.ceil(lotBoucles.quantite * 0.75) && (
        <div className={`rounded-xl border px-3 py-2 text-sm ${lotBoucles.prochainIndex >= lotBoucles.quantite ? "border-red-300 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
          {lotBoucles.prochainIndex >= lotBoucles.quantite ? "Le lot de boucles est épuisé. Ajoutez un nouveau lot dans les Paramètres." : "Le lot de boucles arrive bientôt à sa fin. Pensez à commander un nouveau lot."}
        </div>
      )}

      {notesTerrain.length > 0 && (
        <NotesTerrain initialNotes={notesTerrain.map((note) => ({ ...note, createdAt: note.createdAt.toISOString() }))} />
      )}

      {(rappelsVelage.length > 0 ||
        data.activeHeats.length > 0 ||
        data.heatReturnReminders.length > 0 ||
        showActiveWeighingNews ||
        data.neverWeighedCount > 0 ||
        weaningThresholdNews.length > 0) && (
        <section
          data-layout-section="accueil-actualites-chaleurs"
          data-layout-label="Actualités"
          className="rounded-xl bg-white p-3 shadow"
        >
          <h2 className="mb-2 text-base font-bold text-gray-900">Actualités</h2>
          <div className="space-y-2">
            <RappelsVelage rappels={rappelsVelage} />
            {data.activeHeats.map(({ animal, heat }) => (
              <ActiveHeatAction
                key={animal.id}
                animalId={animal.id}
                animalLabel={`${animal.nutrav}${animal.nobovi ? ` — ${animal.nobovi}` : ""}`}
                observedAt={heat.date.toISOString()}
                variant="home"
              />
            ))}
            {data.heatReturnReminders.length > 0 && (
              <HomeHeatReturnReminders reminders={data.heatReturnReminders.map(({ animal, reminder }) => ({
                heatId: reminder.heat.id,
                animalId: animal.id,
                animalNumber: animal.nutrav,
                animalName: animal.nobovi,
                heatDate: reminder.heat.date.toISOString(),
                day: reminder.day,
                hasBreedingAfterHeat: reminder.hasBreedingAfterHeat,
              }))} />
            )}
            {showActiveWeighingNews && data.activeWeighingSession && (
              <HomeActiveWeighingNews session={{
                id: data.activeWeighingSession.id,
                startedAt: data.activeWeighingSession.startedAt.toISOString(),
                weightCount: data.activeWeighingSession._count.pesees,
              }} />
            )}
            {data.neverWeighedCount > 0 && (
              <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-l-4 border-l-amber-600 bg-amber-50 px-3 py-2">
                <WeighingIcon size={20} className="shrink-0 text-amber-800" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-amber-950">Veaux jamais pesés</p>
                  <p className="text-xs text-amber-800">{data.neverWeighedCount} animaux de 10 mois ou plus</p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto sm:shrink-0">
                  <Link href="/troupeau/pesee/jamais-peses" className="flex min-h-11 items-center px-2 text-sm font-bold text-amber-950 underline">Voir</Link>
                  <Link href="/troupeau/pesee" className="flex min-h-11 items-center px-2 text-xs font-semibold text-amber-900 underline">Démarrer une pesée</Link>
                </div>
              </div>
            )}
            {weaningThresholdNews.map((candidate) => (
              <Link
                key={`weaning-threshold-${candidate.calf.id}`}
                href="/troupeau/sevrage"
                className="block rounded-lg border-l-4 border-l-cyan-500 bg-cyan-50 px-3 py-2"
              >
                <p className="text-sm font-bold text-cyan-950">
                  Sevrage à prévoir — {candidate.calf.nutrav}
                  {candidate.calf.nobovi ? ` ${candidate.calf.nobovi}` : ""} a
                  atteint l’âge prévu.
                </p>
                <p className="mt-0.5 text-xs text-cyan-800">
                  Voir le suivi sevrage et tarissement
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <AccueilTodoSection
        groups={todoGroups}
        weaningDryOffCount={weaningDryOffNowCount}
        weaningDryOff={
          data.weaningDryOff.candidates.length > 0 ? (
            <WeaningDryOffPanel
              initialCandidates={data.weaningDryOff.candidates}
              thresholdMonths={data.weaningDryOff.thresholdMonths}
              motherReproductionStatuses={data.motherReproductionStatuses}
              compact
            />
          ) : undefined
        }
      />

      <details
        data-layout-section="accueil-apercu-elevage"
        data-layout-label="Aperçu de l’élevage"
        className="group rounded-xl bg-white shadow"
      >
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
          <h2 className="text-base font-bold text-gray-900">Aperçu de l’élevage</h2>
          <span className="text-sm font-bold text-gray-400 transition-transform group-open:rotate-180">⌄</span>
        </summary>

        <div className="space-y-4 border-t border-gray-100 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link href="/troupeau" className="rounded-xl bg-green-50 p-3 text-center">
              <div className="text-xl font-bold text-green-800">{data.vachesActives}</div>
              <div className="text-xs text-gray-600">Vaches actives</div>
            </Link>
            <Link href="/reproduction" className="rounded-xl bg-emerald-50 p-3 text-center">
              <div className="text-xl font-bold text-emerald-700">{data.pctPleine}%</div>
              <div className="text-xs text-gray-600">Vaches gestantes</div>
            </Link>
            <Link href="/velage" className={`rounded-xl p-3 text-center ${VELAGE_IMMINENT_COLORS.surface}`}>
              <div className={`text-xl font-bold ${VELAGE_IMMINENT_COLORS.text}`}>{data.velagesPrevus}</div>
              <div className="text-xs text-gray-600">Vêlages sous 30 j</div>
            </Link>
            <Link href="/sanitaire/vaccins" className="rounded-xl bg-blue-50 p-3 text-center">
              <div className="text-sm font-bold text-blue-700">Tableau vaccinal</div>
              <div className="text-xs text-gray-600">Faits et à faire</div>
            </Link>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <Link href="/troupeau" className="rounded-lg border border-gray-200 px-3 py-2 text-center text-xs font-semibold text-gray-700">
              Consulter le troupeau
            </Link>
            <Link href="/reproduction" className="rounded-lg border border-gray-200 px-3 py-2 text-center text-xs font-semibold text-gray-700">
              Détails reproduction
            </Link>
            <Link href="/velage" className="rounded-lg border border-gray-200 px-3 py-2 text-center text-xs font-semibold text-gray-700">
              <CalvingIcon size={20} className="mr-1 inline-block" />Calendrier des vêlages
            </Link>
          </div>
        </div>
      </details>
    </div>
  );
}
