import "server-only";
import { prisma } from "@/lib/prisma";
import { getCategorie } from "@/lib/utils";
import { unifierActesVaccinaux } from "@/lib/vaccine-acts";
import { construireGrilleVaccinale, type AnimalGrille } from "@/lib/vaccine-grid";
import type { StatutProtocoleVaccinal } from "@/lib/vaccine-planner";
import { dosePharmacieValidee } from "@/lib/vaccine-administration";
import { readGridProtocols, projectGridProtocols } from "@/lib/vaccine-grid-protocols";
import { DEBUT_CONTROLE_VELAGES, controlerTracesPrevelage, controlerEcheancesVaccinales, reunirAlertesVaccinales } from "@/lib/vaccine-safety";
export async function chargerGrilleVaccinale(){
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
          select: { date: true, gestation: { select: { id: true, dateVelagePrevue: true } } },
        },
        velagesVache: { where: { date: { gte: DEBUT_CONTROLE_VELAGES } }, select: { date: true, gestation: { select: { id: true, dateVelagePrevue: true, saillie: { select: { date: true } } } } } },
        vaccinations: { where: { statut: "FAIT" }, select: { id: true, vaccin: true, date: true, statut: true, voie: true, dose: true, medicamentId: true, protocoleId: true, etapeProtocoleId: true, gestationId: true }, orderBy: { date: "asc" } },
        // Un vaccin peut être saisi comme simple Traitement (hors séance structurée) : il doit
        // quand même remonter comme fait dans la grille. Voir lib/vaccine-acts.ts.
        traitements: { where: { medicament: { categorie: "VACCIN" } }, select: { id: true, dateDebut: true, medicamentNom: true, medicamentId: true, voie: true, dose: true, uniteDosage: true, protocoleVaccinId: true, etapeProtocoleVaccinId: true, gestationId: true } },
        statutsProtocolesVaccinaux: { select: { protocoleId: true, statut: true, brancheInitialeId: true } },
      },
      orderBy: { nutrav: "asc" },
    }),
    // Les blocs de la grille viennent de la pharmacie, pas seulement des protocoles configurés :
    // un vaccin comme Bovigrip doit avoir son bloc même sans protocole actif.
    prisma.medicament.findMany({
      where: { OR: [{ categorie: "VACCIN", actif: true }, { nom: { contains: "BULTAVO" } }, { nom: { contains: "FCO3" } }] },
      select: { id: true, nom: true, voie: true, preconisations: { select: { id: true, statut: true, voie: true, dose: true, unite: true, doseBase: true, categorieAnimaux: true, agePoidsConcerne: true } } },
      orderBy: { nom: "asc" },
    }),
  ]);

  const protocolesGrille = projectGridProtocols(protocolesDb);

  const animauxGrille: AnimalGrille[] = animauxDb.map((animal) => {
    const categorie = getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie);
    const gestation = animal.saillies[0]?.gestation ?? null;
    return {
      id: animal.id, nutrav: animal.nutrav, nom: animal.nobovi, sexe: animal.sexbov, danaisIso: animal.danais.toISOString(),
      mereNutrav: animal.mere?.nutrav ?? animal.mereTravailManuel ?? null,
      mereNom: animal.mere?.nobovi ?? animal.mereNomManuel ?? null,
      mereLiee: Boolean(animal.mere),
      categorie, nombreVelages: animal._count.velagesVache, groupeNom: animal.groupe?.nom ?? null,
      gestationId: gestation?.id ?? null, dateVelagePrevueIso: gestation?.dateVelagePrevue?.toISOString() ?? null,
      dateSaillieCouranteIso: animal.saillies[0]?.date?.toISOString() ?? null,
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
    protocolesGrille,
    medicamentsVaccin.map((m) => {
      const a = dosePharmacieValidee({ preconisations: m.preconisations, voieLiaison: m.voie });
      return { medicamentId: m.id, nom: m.nom, voie: a?.voie ?? m.voie, dose: a?.dose, uniteDosage: a?.unite };
    })
  );
  const alertesVaccinales = reunirAlertesVaccinales(controlerTracesPrevelage(animauxGrille, protocolesGrille, new Map(animauxDb.map(a=>[a.id,a.velagesVache]))), controlerEcheancesVaccinales(grille));
  return {grille,animauxGrille,alertesVaccinales};
}
