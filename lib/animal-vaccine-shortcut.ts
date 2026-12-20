import "server-only";

import { prisma } from "@/lib/prisma";
import { getCategorie } from "@/lib/utils";
import { getCurrentCycleBreeding } from "@/lib/current-reproduction-cycle";
import { unifierActesVaccinaux } from "@/lib/vaccine-acts";
import { construireGrilleVaccinale, extraireActionsPrevues } from "@/lib/vaccine-grid";
import { readGridProtocols, projectGridProtocols } from "@/lib/vaccine-grid-protocols";
import { voieCourte } from "@/lib/vaccine-table-presentation";
import type { StatutProtocoleVaccinal } from "@/lib/vaccine-planner";
import { terrainVaccinDecisionKey } from "@/lib/terrain-vaccine-decisions";
import type { VaccinationSessionPreset } from "@/lib/vaccination-session";

export type CibleVaccinFiche = { nutrav: string; protocole: string; etape: string; medicament: string; debut: string; fin: string };

export function estCibleVaccinFiche(value: unknown): value is CibleVaccinFiche {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return v.nutrav === "0555" && [v.protocole, v.etape, v.medicament, v.debut, v.fin].every(
    (part) => typeof part === "string" && part.length > 0 && part.length <= 180,
  );
}

export async function relireEcheanceVaccinale(cible: CibleVaccinFiche) {
  const [animal, protocoles, medicament] = await Promise.all([
    prisma.animal.findUnique({
      where: { nutrav: cible.nutrav },
      select: {
        id: true, nutrav: true, nobovi: true, sexbov: true, statut: true, danais: true, estGenisse: true, categorie: true,
        groupe: { select: { nom: true } }, _count: { select: { velagesVache: true } },
        velagesVache: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
        saillies: { orderBy: { date: "desc" }, select: { id: true, date: true, gestation: { select: { id: true, etat: true, dateVelagePrevue: true } } } },
        vaccinations: { orderBy: { date: "asc" }, include: { medicament: { select: { nom: true } }, etapeProtocole: { select: { label: true } } } },
        traitements: {
          where: { medicament: { categorie: "VACCIN" } },
          select: { id: true, dateDebut: true, medicamentId: true, medicamentNom: true, protocoleVaccinId: true, etapeProtocoleVaccinId: true, gestationId: true, voie: true, dose: true, uniteDosage: true },
        },
        statutsProtocolesVaccinaux: { select: { protocoleId: true, statut: true, brancheInitialeId: true } },
      },
    }),
    readGridProtocols(),
    prisma.medicament.findUnique({ where: { id: cible.medicament }, select: { id: true, nom: true, actif: true, categorie: true } }),
  ]);
  if (!animal || animal.statut !== "ACTIF" || animal.sexbov !== "F" || !medicament?.actif || medicament.categorie !== "VACCIN") return null;
  const protocole = protocoles.find((p) => p.id === cible.protocole);
  const etape = protocole?.etapes.find((e) => e.id === cible.etape);
  if (!protocole || !etape || !(etape.medicaments.length
    ? etape.medicaments.some((m) => m.medicamentId === medicament.id)
    : protocole.etapes.some((e) => e.medicaments.some((m) => m.medicamentId === medicament.id)))) return null;

  const derniereGestation = getCurrentCycleBreeding(animal.saillies, animal.velagesVache[0]?.date ?? null)?.gestation;
  const gestation = derniereGestation && (derniereGestation.etat === "VERT" || derniereGestation.etat === "ROSE") ? derniereGestation : null;
  // Même grille et mêmes actes que le résumé. Ne pas rattacher la demande à une autre étape si la fenêtre a changé.
  const grille = construireGrilleVaccinale([{
    id: animal.id, nutrav: animal.nutrav, nom: animal.nobovi, sexe: animal.sexbov, danaisIso: animal.danais.toISOString(),
    categorie: getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie),
    nombreVelages: animal._count.velagesVache, groupeNom: animal.groupe?.nom ?? null,
    gestationId: gestation?.id ?? null, dateVelagePrevueIso: gestation?.dateVelagePrevue?.toISOString() ?? null,
    statutsProtocoles: animal.statutsProtocolesVaccinaux.map((s) => ({ ...s, statut: s.statut as StatutProtocoleVaccinal })),
    actes: unifierActesVaccinaux(animal.vaccinations.map((v) => ({ ...v, sourceId: v.id, vaccin: v.medicament?.nom ?? v.vaccin, etapeLabel: v.etapeProtocole?.label ?? null })), animal.traitements),
  }], projectGridProtocols(protocoles), []);
  const action = extraireActionsPrevues(grille).find((a) =>
    a.protocoleId === cible.protocole && a.etapeId === cible.etape && a.medicamentId === medicament.id
      && a.dateMin.toISOString() === cible.debut && a.dateMax.toISOString() === cible.fin);
  if (!action || (action.dateVelageReference && !gestation)) return null;

  const preset = {
    protocoleId: protocole.id, vaccin: medicament.nom, medicamentId: medicament.id,
    voie: action.voie && action.voie !== "À renseigner" ? voieCourte(action.voie) ?? "" : "",
    dose: null, uniteDosage: null,
    animaux: [{
      animalId: animal.id, nutrav: animal.nutrav, etapeProtocoleId: action.etapeId,
      gestationId: action.dateVelageReference ? gestation?.id ?? null : null, typeInjection: null,
    }],
  } satisfies VaccinationSessionPreset;
  return { preset, etapeLabel: action.etapeLabel, decisionKey: terrainVaccinDecisionKey(action), cible };
}

