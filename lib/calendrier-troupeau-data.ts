import "server-only";

import { prisma } from "@/lib/prisma";
import { syncAutomaticEchoRequests } from "@/lib/echo-requests";
import { getWeaningDryOffCandidates } from "@/lib/weaning-dry-off-data";
import { parseReproductionRules } from "@/lib/reproduction-rules";
import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import { getAttenteInfoForTraitement } from "@/lib/withdrawal";
import { ECHOGRAPHY_WAIT_DAYS, getCategorie } from "@/lib/utils";
import { unifierActesVaccinaux } from "@/lib/vaccine-acts";
import { construireGrilleVaccinale, extraireActionsPrevues, type AnimalGrille } from "@/lib/vaccine-grid";
import type { StatutProtocoleVaccinal } from "@/lib/vaccine-planner";
import { readGridProtocols, projectGridProtocols } from "@/lib/vaccine-grid-protocols";
import type { ActionAgenda } from "@/lib/vaccine-agenda";
import {
  evenementsBouclages,
  evenementsEchos,
  evenementsFinsAttente,
  evenementsGestations,
  evenementsNotes,
  evenementsRetoursChaleur,
  evenementsSevrages,
  evenementsVaccins,
  type EvenementCalendrier,
} from "@/lib/calendrier-troupeau";

const JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Actions vaccinales prévues : même chargement et même calcul que le tableau
 * vaccinal (app/sanitaire/vaccins/page.tsx). Garder les deux alignés :
 * tests/calendrier-troupeau-ui.test.mjs vérifie les points clés.
 */
async function chargerActionsVaccinales(): Promise<ActionAgenda[]> {
  const [protocolesDb, animauxDb, medicamentsVaccin] = await Promise.all([
    readGridProtocols(),
    prisma.animal.findMany({
      where: { statut: "ACTIF" },
      select: {
        id: true, nutrav: true, nobovi: true, sexbov: true, danais: true, estGenisse: true, categorie: true,
        mere: { select: { nutrav: true, nobovi: true } },
        mereTravailManuel: true,
        mereNomManuel: true,
        groupe: { select: { nom: true } },
        _count: { select: { velagesVache: true } },
        saillies: {
          where: { gestation: { is: { etat: { in: ["VERT", "ROSE"] } } } },
          orderBy: { date: "desc" },
          take: 1,
          select: { gestation: { select: { id: true, dateVelagePrevue: true } } },
        },
        vaccinations: { where: { statut: "FAIT" }, select: { id: true, vaccin: true, date: true, statut: true, voie: true, dose: true, medicamentId: true, protocoleId: true, etapeProtocoleId: true, gestationId: true }, orderBy: { date: "asc" } },
        traitements: { where: { medicament: { categorie: "VACCIN" } }, select: { id: true, dateDebut: true, medicamentNom: true, medicamentId: true, voie: true, dose: true, uniteDosage: true, protocoleVaccinId: true, etapeProtocoleVaccinId: true, gestationId: true } },
        statutsProtocolesVaccinaux: { select: { protocoleId: true, statut: true, brancheInitialeId: true } },
      },
      orderBy: { nutrav: "asc" },
    }),
    prisma.medicament.findMany({
      where: { OR: [{ categorie: "VACCIN", actif: true }, { nom: { contains: "BULTAVO" } }, { nom: { contains: "FCO3" } }] },
      select: { id: true, nom: true, voie: true },
      orderBy: { nom: "asc" },
    }),
  ]);

  const animauxGrille: AnimalGrille[] = animauxDb.map((animal) => {
    const gestation = animal.saillies[0]?.gestation ?? null;
    return {
      id: animal.id, nutrav: animal.nutrav, nom: animal.nobovi, sexe: animal.sexbov, danaisIso: animal.danais.toISOString(),
      mereNutrav: animal.mere?.nutrav ?? animal.mereTravailManuel ?? null,
      mereNom: animal.mere?.nobovi ?? animal.mereNomManuel ?? null,
      mereLiee: Boolean(animal.mere),
      categorie: getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie),
      nombreVelages: animal._count.velagesVache, groupeNom: animal.groupe?.nom ?? null,
      gestationId: gestation?.id ?? null, dateVelagePrevueIso: gestation?.dateVelagePrevue?.toISOString() ?? null,
      statutsProtocoles: animal.statutsProtocolesVaccinaux.map((statut) => ({
        protocoleId: statut.protocoleId,
        statut: statut.statut as StatutProtocoleVaccinal,
        brancheInitialeId: statut.brancheInitialeId,
      })),
      actes: unifierActesVaccinaux(
        animal.vaccinations.map((vaccination) => ({ ...vaccination, sourceType: "VACCINATION" as const, sourceId: vaccination.id })),
        animal.traitements,
      ),
    };
  });

  const grille = construireGrilleVaccinale(
    animauxGrille,
    projectGridProtocols(protocolesDb),
    medicamentsVaccin.map((m) => ({ medicamentId: m.id, nom: m.nom, voie: m.voie })),
  );
  return extraireActionsPrevues(grille).map((action) => ({
    animalId: action.animalId,
    nutrav: action.nutrav,
    nom: action.nom,
    medicamentId: action.medicamentId,
    medicamentNom: action.medicamentNom,
    protocoleId: action.protocoleId,
    etapeId: action.etapeId,
    etapeLabel: action.etapeLabel,
    typeEtape: action.typeEtape,
    statut: action.statut,
    dateMin: action.dateMin.toISOString(),
    dateMax: action.dateMax.toISOString(),
    dateVelageReference: action.dateVelageReference?.toISOString() ?? null,
  }));
}

/** Tous les événements à venir du troupeau, jusqu'à la date « fin » incluse. */
export async function chargerEvenementsCalendrier(fin: Date, aujourdhui = new Date()): Promise<EvenementCalendrier[]> {
  await syncAutomaticEchoRequests();
  const finBolus = new Date(fin.getTime() + 45 * JOUR_MS);

  const [gestations, capteurs, demandesEcho, aEchographier, femelles, config, traitements, veauxABoucler, sevrages, notes, actionsVaccinales] =
    await Promise.all([
      prisma.gestation.findMany({
        where: {
          etat: { in: ["VERT", "ROSE"] },
          velage: { is: null },
          dateVelagePrevue: { gte: new Date(aujourdhui.getTime() - 30 * JOUR_MS), lte: finBolus },
          saillie: { animal: { statut: "ACTIF" } },
        },
        select: {
          id: true,
          dateVelagePrevue: true,
          saillie: {
            select: {
              date: true,
              animal: { select: { id: true, nutrav: true, nobovi: true, velagesVache: { orderBy: { date: "desc" }, take: 1, select: { date: true } } } },
            },
          },
        },
        orderBy: { dateVelagePrevue: "asc" },
      }),
      prisma.capteurVelage.findMany({ where: { actif: true }, select: { animalNutrav: true } }),
      prisma.demandeEchographie.findMany({
        where: { etat: "A_FAIRE", animal: { statut: "ACTIF" } },
        select: { animalId: true, planifieeAt: true, createdAt: true, motif: true, saillie: { select: { date: true } }, animal: { select: { nutrav: true, nobovi: true } } },
      }),
      prisma.animal.findMany({ where: { statut: "ACTIF", aEchographier: true }, select: { id: true, nutrav: true, nobovi: true } }),
      prisma.animal.findMany({
        where: { statut: "ACTIF", sexbov: "F", chaleurs: { some: {} } },
        select: {
          id: true, nutrav: true, nobovi: true, reproductionEtatManuel: true, reproductionEtatModifieAt: true,
          chaleurs: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
          saillies: { select: { date: true, gestation: { select: { etat: true } } } },
          velagesVache: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
        },
      }),
      prisma.exploitationConfig.findUnique({ where: { id: "singleton" }, select: { reproductionRulesJson: true } }).catch(() => null),
      prisma.traitement.findMany({
        where: { animal: { statut: "ACTIF" }, dateDebut: { gte: new Date(aujourdhui.getTime() - 400 * JOUR_MS) } },
        select: {
          id: true, dateDebut: true, dureeJours: true, notes: true, medicamentNom: true,
          delaiAttenteViandeJ: true, delaiAttenteLaitJ: true,
          medicament: { select: { delaiAttenteViandeJ: true, delaiAttenteLaitJ: true } },
          animal: { select: { nutrav: true, nobovi: true } },
        },
      }),
      prisma.animal.findMany({
        where: { statut: "ACTIF", boucleFaite: false, velageVeau: { isNot: null } },
        select: { nutrav: true, nobovi: true, danais: true },
        orderBy: { danais: "asc" },
      }),
      getWeaningDryOffCandidates(aujourdhui),
      prisma.noteTerrain.findMany({ where: { traitee: false }, select: { id: true, texte: true, createdAt: true } }).catch(() => []),
      chargerActionsVaccinales(),
    ]);

  // Une gestation restée ouverte alors que la vache a vêlé depuis la saillie n'est plus en cours.
  const gestationsEnCours = gestations.filter((gestation) => {
    const dernierVelage = gestation.saillie.animal.velagesVache[0]?.date;
    return gestation.dateVelagePrevue && !(dernierVelage && dernierVelage > gestation.saillie.date);
  });
  const capteursPoses = new Set(capteurs.map((capteur) => capteur.animalNutrav).filter(Boolean));

  const echos = [
    ...demandesEcho.map((demande) => ({
      animalId: demande.animalId,
      animal: { nutrav: demande.animal.nutrav, nom: demande.animal.nobovi },
      date: demande.planifieeAt
        ?? (demande.saillie ? new Date(demande.saillie.date.getTime() + ECHOGRAPHY_WAIT_DAYS * JOUR_MS) : demande.createdAt),
      motif: demande.motif,
    })),
    ...aEchographier.map((animal) => ({ animalId: animal.id, animal: { nutrav: animal.nutrav, nom: animal.nobovi }, date: null, motif: null })),
  ];

  // Même conditions que le rappel de l'accueil (lib/heat-return-monitoring.ts).
  const chaleurs = femelles.flatMap((femelle) => {
    const derniereChaleur = femelle.chaleurs[0]?.date;
    const dernierVelage = femelle.velagesVache[0]?.date ?? null;
    if (!derniereChaleur || (dernierVelage && derniereChaleur <= dernierVelage)) return [];
    const cycle = femelle.saillies.filter((saillie) => !dernierVelage || saillie.date > dernierVelage);
    if (cycle.some((saillie) => saillie.gestation?.etat === "VERT")) return [];
    const manuel = effectiveManualReproduction(femelle.reproductionEtatManuel, femelle.reproductionEtatModifieAt, dernierVelage);
    if (manuel === "VERT" || manuel === "ROSE") return [];
    return [{ animalId: femelle.id, animal: { nutrav: femelle.nutrav, nom: femelle.nobovi }, derniereChaleur }];
  });

  const finsAttente = traitements.flatMap((traitement) => {
    const { dateFinAttenteViande } = getAttenteInfoForTraitement(traitement, aujourdhui);
    if (!dateFinAttenteViande || dateFinAttenteViande > fin) return [];
    return [{
      traitementId: traitement.id,
      animal: { nutrav: traitement.animal.nutrav, nom: traitement.animal.nobovi },
      medicamentNom: traitement.medicamentNom,
      dateFinViande: dateFinAttenteViande,
    }];
  });

  return [
    ...evenementsGestations(
      gestationsEnCours.map((gestation) => ({
        id: gestation.id,
        animal: { nutrav: gestation.saillie.animal.nutrav, nom: gestation.saillie.animal.nobovi },
        dateVelagePrevue: gestation.dateVelagePrevue as Date,
        capteurPose: capteursPoses.has(gestation.saillie.animal.nutrav),
      })),
      aujourdhui,
    ),
    ...evenementsEchos(echos, aujourdhui),
    ...evenementsRetoursChaleur(chaleurs, parseReproductionRules(config?.reproductionRulesJson).heatReturnMonitoring, aujourdhui),
    ...evenementsVaccins(actionsVaccinales, aujourdhui),
    ...evenementsFinsAttente(finsAttente, aujourdhui),
    ...evenementsBouclages(veauxABoucler.map((veau) => ({ animal: { nutrav: veau.nutrav, nom: veau.nobovi }, naissance: veau.danais })), aujourdhui),
    ...evenementsSevrages(
      sevrages.candidates
        .filter((candidate) => candidate.needsWeaning && !candidate.recentlyWeaned)
        .map((candidate) => ({
          veau: { id: candidate.calf.id, nutrav: candidate.calf.nutrav, nom: candidate.calf.nobovi },
          mere: { nutrav: candidate.mother.nutrav },
          dateSeuil: new Date(candidate.thresholdDate),
          tarirLaMere: candidate.needsDryOff,
        })),
      aujourdhui,
    ),
    ...evenementsNotes(notes).map(event => {
      const match = /^Pesée prévue · (\d+) · (\d{2})\/(\d{2})\/(\d{4})$/.exec(event.titre);
      if (!match) return event;
      const [, nutrav, jj, mm, an] = match;
      const jour = [an,mm,jj].join("-");
      const actuel = aujourdhui.toLocaleDateString("sv-SE", {timeZone:"Europe/Paris"});
      return {...event, jour: jour < actuel ? actuel : jour, titre:"Pesée prévue", animal:{nutrav,nom:null},
        detail:"Prévue le "+[jj,mm,an].join("/"), href:"/troupeau/"+nutrav+"?onglet=identite#actions-essentielles"};
    }),
  ];
}
