import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evenementsBouclages,
  evenementsEchos,
  evenementsFinsAttente,
  evenementsGestations,
  evenementsRetoursChaleur,
  evenementsVaccins,
  grouperParJour,
  jourAffichage,
  libelleMotifEcho,
  moisDepuisParametre,
  parametreMois,
  type EvenementCalendrier,
} from "./calendrier-troupeau.ts";
import type { ActionAgenda } from "./vaccine-agenda.ts";

const aujourdhui = new Date("2026-11-30T12:00:00Z");
const dans = (jours: number) => new Date(aujourdhui.getTime() + jours * 86400000);
const lilas = { nutrav: "0001", nom: "Lilas" };

test("une tâche passée encore à faire s'affiche aujourd'hui, une tâche future à sa date", () => {
  assert.deepEqual(jourAffichage(dans(-3), aujourdhui), { jour: "2026-11-30", enAttente: true });
  assert.deepEqual(jourAffichage(dans(4), aujourdhui), { jour: "2026-12-04", enAttente: false });
});

test("vêlage prévu à son terme, capteur signalé sous 23 jours, bolus seulement pendant J-45 à J-21", () => {
  const proche = evenementsGestations([{ id: "g1", animal: lilas, dateVelagePrevue: dans(10), capteurPose: false }], aujourdhui);
  assert.equal(proche.length, 1, "fenêtre bolus déjà fermée à J-10");
  assert.equal(proche[0].jour, "2026-12-10");
  assert.match(proche[0].detail ?? "", /capteur à poser/i);

  const loin = evenementsGestations([{ id: "g2", animal: lilas, dateVelagePrevue: dans(40), capteurPose: true }], aujourdhui);
  const bolus = loin.find((evenement) => evenement.type === "BOLUS");
  assert.ok(bolus);
  assert.equal(bolus.jour, "2026-11-30", "fenêtre ouverte depuis J-45 : à faire aujourd'hui");
  assert.equal(bolus.enAttente, true);
  assert.doesNotMatch(loin[0].detail ?? "", /capteur/);
});

test("une seule écho par animal, à la date la plus proche ; sans date, aujourd'hui", () => {
  const echos = evenementsEchos([
    { animalId: "a", animal: lilas, date: dans(9), motif: null },
    { animalId: "a", animal: lilas, date: dans(5), motif: "Saillie du 26/10" },
    { animalId: "b", animal: { nutrav: "0002", nom: null }, date: null, motif: null },
  ], aujourdhui);
  assert.equal(echos.length, 2);
  assert.equal(echos.find((echo) => echo.id === "echo:a")?.jour, "2026-12-05");
  assert.equal(echos.find((echo) => echo.id === "echo:b")?.jour, "2026-11-30");
});

test("retour en chaleur : fenêtre du réglage, rien si la fenêtre est passée ou la surveillance coupée", () => {
  const regle = { enabled: true, startDay: 18, endDay: 24 };
  const [retour] = evenementsRetoursChaleur([{ animalId: "a", animal: lilas, derniereChaleur: dans(-2) }], regle, aujourdhui);
  assert.equal(retour.jour, "2026-12-16");
  assert.equal(retour.echeance, "Du 16 déc. au 22 déc.");
  assert.equal(evenementsRetoursChaleur([{ animalId: "a", animal: lilas, derniereChaleur: dans(-30) }], regle, aujourdhui).length, 0);
  assert.equal(evenementsRetoursChaleur([{ animalId: "a", animal: lilas, derniereChaleur: dans(-2) }], { ...regle, enabled: false }, aujourdhui).length, 0);
});

test("vaccins : mêmes groupes que l'agenda vaccinal, en retard affiché aujourd'hui", () => {
  const action = (animalId: string, nutrav: string, statut: ActionAgenda["statut"]): ActionAgenda => ({
    animalId, nutrav, nom: null, medicamentId: "m1", medicamentNom: "BOVILIS", protocoleId: "p1", etapeId: "e1",
    etapeLabel: "Rappel", typeEtape: "ENTRETIEN", statut, dateMin: dans(-10).toISOString(), dateMax: dans(-5).toISOString(), dateVelageReference: null,
  });
  const numeros = ["0001", "0002", "0003", "0004", "0005", "0006", "0007"];
  const [groupe] = evenementsVaccins(numeros.map((numero) => action(numero, numero, "EN_RETARD")), aujourdhui);
  assert.equal(groupe.jour, "2026-11-30");
  assert.equal(groupe.enAttente, true);
  assert.deepEqual(groupe.numerosAnimaux, numeros);
  assert.equal(groupe.echeance, "Du 20 nov. au 25 nov.");
});

test("fin de délai d'attente : seulement à venir ; bouclage : aujourd'hui avec l'âge", () => {
  const fins = evenementsFinsAttente([
    { traitementId: "t1", animal: lilas, medicamentNom: "X", dateFinViande: dans(-1) },
    { traitementId: "t2", animal: lilas, medicamentNom: "Y", dateFinViande: dans(6) },
  ], aujourdhui);
  assert.deepEqual(fins.map((fin) => fin.id), ["attente:t2"]);
  const [bouclage] = evenementsBouclages([{ animal: { nutrav: "0013", nom: null }, naissance: dans(-18) }], aujourdhui);
  assert.equal(bouclage.jour, "2026-11-30");
  assert.match(bouclage.detail ?? "", /18 jours/);
});

test("les tâches en attente passent en tête du jour", () => {
  const base = { categorie: "repro" as const, type: "VELAGE" as const, titre: "t", href: "/" };
  const liste: EvenementCalendrier[] = [
    { ...base, id: "1", jour: "2026-11-30", animal: { nutrav: "0001", nom: null } },
    { ...base, id: "2", jour: "2026-11-30", animal: { nutrav: "0009", nom: null }, enAttente: true },
  ];
  assert.deepEqual(grouperParJour(liste).get("2026-11-30")?.map((evenement) => evenement.id), ["2", "1"]);
});

test("mois affiché depuis l'adresse, mois courant si la valeur est invalide", () => {
  assert.equal(parametreMois(moisDepuisParametre("2027-02", aujourdhui)), "2027-02");
  assert.equal(parametreMois(moisDepuisParametre("2027-13", aujourdhui)), parametreMois(aujourdhui));
  assert.equal(parametreMois(moisDepuisParametre(undefined, aujourdhui)), parametreMois(aujourdhui));
});

test("motifs d'écho lisibles, jamais un code brut", () => {
  assert.equal(libelleMotifEcho("DIAGNOSTIC_GESTATION"), "Diagnostic de gestation");
  assert.equal(libelleMotifEcho("CONTROLE_SUPPLEMENTAIRE"), "Contrôle supplémentaire");
  assert.equal(libelleMotifEcho("BOITERIE"), "Boiterie");
  assert.equal(libelleMotifEcho("Revoir la vache"), "Revoir la vache");
  assert.equal(libelleMotifEcho(null), null);
});
