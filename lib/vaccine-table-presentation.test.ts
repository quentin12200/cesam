import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { alerteDejaPresentee, finFenetreProche, classeStatutVaccinal, comparerUrgenceVaccinale, comparerEcheanceVaccinale, comparerUrgenceVaccinaleLigne, prioriteVaccinaleLigne, resumerPrioritesVaccinales, nomsControleBlocVaccinal, formatTempsAvantVelage, type CelluleVaccinaleTri, type AlerteVaccinaleTri } from "./vaccine-table-presentation.ts";

test("les cinq statuts ont des couleurs distinctes et le vert est réservé au fait", () => {
  const classes = ["PREVU", "BIENTOT", "A_FAIRE", "EN_RETARD", "FAIT"].map((statut) => classeStatutVaccinal[statut as keyof typeof classeStatutVaccinal]);
  assert.equal(new Set(classes).size, 5);
  assert.ok(classes[4].includes("green"));
  assert.ok(classes.slice(0, 4).every((classe) => !classe.includes("green")));
});

test("le tri vaccinal place retard, à faire, bientôt, prévu plus tard puis sans échéance", () => {
  const cellules: CelluleVaccinaleTri[] = [
    { statut: "VIDE", date: null },
    { statut: "PREVU", date: "2026-12-20T00:00:00.000Z" },
    { statut: "PREVU", date: "2026-11-05T00:00:00.000Z" },
    { statut: "A_FAIRE", date: "2026-12-01T00:00:00.000Z" },
    { statut: "EN_RETARD", date: "2026-09-01T00:00:00.000Z" },
    { statut: "BIENTOT", date: "2026-10-15T00:00:00.000Z" },
  ];
  assert.deepEqual(cellules.sort(comparerUrgenceVaccinale).map((cellule) => cellule.statut), ["EN_RETARD", "A_FAIRE", "BIENTOT", "PREVU", "PREVU", "VIDE"]);
  const prevus = cellules.filter((cellule) => cellule.statut === "PREVU").map((cellule) => cellule.date);
  assert.deepEqual(prevus, ["2026-11-05T00:00:00.000Z", "2026-12-20T00:00:00.000Z"]);
});

test("à urgence égale, l'échéance la plus proche vient en premier", () => {
  const proche = { statut: "A_FAIRE", date: "2026-10-10T00:00:00.000Z" } as const;
  const loin = { statut: "A_FAIRE", date: "2026-11-10T00:00:00.000Z" } as const;
  assert.ok(comparerUrgenceVaccinale(proche, loin) < 0);
});

test("le temps avant vêlage est lisible en jours puis en mois", () => {
  const reference = new Date("2026-10-01T12:00:00Z");
  assert.equal(formatTempsAvantVelage("2026-10-19T12:00:00Z", reference), "J-18");
  assert.equal(formatTempsAvantVelage("2026-12-13T12:00:00Z", reference), "2 m 12 j");
  assert.equal(formatTempsAvantVelage("2027-01-01T12:00:00Z", reference), "3 m");
});

test("tri Primo : date croissante même si le statut est différent", () => {
  const cellules: CelluleVaccinaleTri[] = [
    { statut: "A_FAIRE", date: "2026-11-20" },
    { statut: "EN_RETARD", date: "2026-11-01" },
    { statut: "BIENTOT", date: "2026-10-01" },
    { statut: "PREVU", date: "2026-12-01" },
  ];
  assert.deepEqual(cellules.sort(comparerEcheanceVaccinale).map(c => c.date),
    ["2026-10-01", "2026-11-01", "2026-11-20", "2026-12-01"]);
});

test("tri Primo : dates absentes ou invalides en dernier, sans NaN", () => {
  const cellules: CelluleVaccinaleTri[] = [
    { statut: "A_FAIRE", date: "inconnue" },
    { statut: "VIDE", date: null },
    { statut: "EN_RETARD", date: "2026-09-01" },
    { statut: "A_FAIRE", date: "2026-11-01" },
  ];
  cellules.sort(comparerEcheanceVaccinale);
  assert.deepEqual(cellules.slice(0, 2).map(c => c.date), ["2026-09-01", "2026-11-01"]);
  assert.equal(comparerEcheanceVaccinale(cellules[2], cellules[3]), 0);
});

test("tri Primo décroissant : dates manquantes toujours à la fin", () => {
  const dates: CelluleVaccinaleTri[] = [
    { statut: "VIDE", date: null },
    { statut: "PREVU", date: "2026-10-01" },
    { statut: "A_FAIRE", date: "2026-11-01" },
  ];
  dates.sort((a, b) => comparerEcheanceVaccinale(a, b, -1));
  assert.deepEqual(dates.map(c => c.date), ["2026-11-01", "2026-10-01", null]);
});


const referenceTri = "2027-01-10";
const celluleTri = (statut: CelluleVaccinaleTri["statut"], debut: string, fin: string): CelluleVaccinaleTri => ({
  statut, date: debut, fenetre: { debut, fin },
});

test("les fenêtres urgentes sont rangées par fin, puis les ouvertures futures, et jamais par date d'injection passée", () => {
  const cas: { nom: string; cellule: CelluleVaccinaleTri }[] = [
    { nom: "fait", cellule: { statut: "FAIT", date: "2025-02-01" } },
    { nom: "vide", cellule: { statut: "VIDE", date: null, motifSansEcheance: "HORS_CIBLE" } },
    { nom: "prevu", cellule: celluleTri("PREVU", "2027-02-01", "2027-03-01") },
    { nom: "bientot", cellule: celluleTri("BIENTOT", "2027-01-15", "2027-01-30") },
    { nom: "a-faire-fin-tardive", cellule: celluleTri("A_FAIRE", "2026-12-01", "2027-02-20") },
    { nom: "a-faire-fin-prochaine", cellule: celluleTri("A_FAIRE", "2027-01-06", "2027-01-20") },
    { nom: "fin-j3", cellule: celluleTri("A_FAIRE", "2026-12-01", "2027-01-13") },
    { nom: "fin-aujourdhui", cellule: celluleTri("A_FAIRE", "2027-01-02", "2027-01-10") },
    { nom: "retard-recent", cellule: celluleTri("EN_RETARD", "2026-12-01", "2027-01-09") },
    { nom: "retard-ancien", cellule: celluleTri("EN_RETARD", "2026-12-15", "2026-12-31") },
  ];
  assert.deepEqual(cas.sort((a, b) => comparerUrgenceVaccinale(a.cellule, b.cellule, referenceTri)).map(c => c.nom),
    ["retard-ancien", "retard-recent", "fin-aujourdhui", "fin-j3", "a-faire-fin-prochaine", "a-faire-fin-tardive", "bientot", "prevu", "fait", "vide"]);
});

test("une case faite est priorisée selon son prochain rappel, non son historique", () => {
  const ancienne: CelluleVaccinaleTri = {
    statut: "FAIT", date: "2025-01-01",
    prochaine: { statut: "A_FAIRE", date: "2026-12-20", fenetre: { debut: "2026-12-20", fin: "2027-01-12" } },
  };
  assert.equal(prioriteVaccinaleLigne([ancienne], [], referenceTri).rang, 1);
  assert.ok(comparerUrgenceVaccinale(ancienne, celluleTri("A_FAIRE", "2026-12-01", "2027-01-20"), referenceTri) < 0);
});

test("une alerte pré-vêlage indépendante rend urgente même une cellule vide", () => {
  const vide: CelluleVaccinaleTri = { statut: "VIDE", date: null };
  const alerte: AlerteVaccinaleTri = { motif: "VELAGE_SANS_TRACE", limite: "2026-12-22", velage: "2027-01-05" };
  const proche: AlerteVaccinaleTri = { motif: "FIN_PROCHE", limite: "2027-01-11", velage: null };
  const normale: AlerteVaccinaleTri = { motif: "TRACE_MANQUANTE", limite: "2027-01-22", velage: null };
  const future: AlerteVaccinaleTri = { motif: "A_PREVOIR", debut: "2027-01-17", limite: "2027-02-18", velage: null };
  const retard = prioriteVaccinaleLigne([vide], [alerte], referenceTri);
  const fin = prioriteVaccinaleLigne([vide], [proche], referenceTri);
  const faire = prioriteVaccinaleLigne([vide], [normale], referenceTri);
  const prevoir = prioriteVaccinaleLigne([vide], [future], referenceTri);
  assert.equal(retard.rang, 4);
  assert.deepEqual([fin.rang, faire.rang, prevoir.rang], [1, 2, 3]);
  assert.ok(comparerUrgenceVaccinaleLigne(retard, fin) > 0);
  assert.ok(comparerUrgenceVaccinaleLigne(fin, faire) < 0);
  assert.ok(comparerUrgenceVaccinaleLigne(faire, prevoir) < 0);
  assert.ok(comparerUrgenceVaccinaleLigne(prevoir, prioriteVaccinaleLigne([vide], [], referenceTri)) < 0);
});

test("une ligne prend la priorité maximale sur ses vaccins visibles, même si une autre case est faite", () => {
  const fait: CelluleVaccinaleTri = { statut: "FAIT", date: "2025-02-01" };
  const retard = celluleTri("EN_RETARD", "2026-12-01", "2027-01-02");
  const futur = celluleTri("BIENTOT", "2027-01-15", "2027-02-10");
  assert.equal(prioriteVaccinaleLigne([fait, retard, futur], [], referenceTri).rang, 0);
  assert.equal(prioriteVaccinaleLigne([fait, futur], [], referenceTri).rang, 3);
  assert.equal(prioriteVaccinaleLigne([fait], [], referenceTri).rang, 5);
});

test("les contrôles sans échéance ne donnent pas de date inventée et sont ordonnés sans NaN", () => {
  const ambigu: CelluleVaccinaleTri = { statut: "VIDE", date: null, aValider: true };
  const impossible: CelluleVaccinaleTri = { statut: "VIDE", date: null, motifSansEcheance: "CALCUL_A_CONFIRMER" };
  assert.equal(prioriteVaccinaleLigne([ambigu], [], referenceTri).jour, Infinity);
  assert.equal(comparerUrgenceVaccinale(ambigu, impossible, referenceTri), 0);
  assert.equal(comparerUrgenceVaccinale({ statut: "EN_RETARD", date: "inconnue" }, { statut: "EN_RETARD", date: null }, referenceTri), 0);
  assert.ok(comparerUrgenceVaccinale(celluleTri("EN_RETARD", "2026-12-01", "2027-01-03"), ambigu, referenceTri) < 0);
});

test("une alerte Cryptium rejoint sa vraie colonne malgré un libellé de protocole combiné", () => {
  assert.deepEqual(nomsControleBlocVaccinal({ nom: "CRYPTO | ROTAVEC", sousColonnes: [{ medicamentNom: "BOVILIS CRYPTIUM" }] }), ["Cryptium"]);
  assert.deepEqual(nomsControleBlocVaccinal({ nom: "CRYPTO | ROTAVEC", sousColonnes: [{ medicamentNom: "BOVILIS CRYPTIUM" }, { medicamentNom: "ROTAVEC CORONA" }] }), ["Cryptium", "Rotavec"]);
  assert.deepEqual(nomsControleBlocVaccinal({ nom: "CRYPTO | ROTAVEC", sousColonnes: [{ medicamentNom: null }] }), ["CRYPTO | ROTAVEC"]);
});

test("le résumé compact du vaccin filtré compte chaque animal selon sa priorité maximale", () => {
  const vide: CelluleVaccinaleTri = { statut: "VIDE", date: null };
  const fait: CelluleVaccinaleTri = { statut: "FAIT", date: "2026-10-01" };
  const alerte: AlerteVaccinaleTri = { motif: "VELAGE_SANS_TRACE", limite: "2026-12-22", velage: "2027-01-05" };
  const priorites = [
    prioriteVaccinaleLigne([vide, fait], [alerte, alerte], referenceTri),
    prioriteVaccinaleLigne([celluleTri("A_FAIRE", "2027-01-01", "2027-01-12")], [], referenceTri),
    prioriteVaccinaleLigne([celluleTri("A_FAIRE", "2027-01-01", "2027-01-22")], [], referenceTri),
    prioriteVaccinaleLigne([celluleTri("PREVU", "2027-02-01", "2027-03-01")], [], referenceTri),
    prioriteVaccinaleLigne([fait], [], referenceTri),
  ];
  assert.deepEqual(resumerPrioritesVaccinales(priorites,referenceTri), { enRetard: 0, finProche: 1, aFaire: 1, bientot:0, aPrevoir: 1, aVerifier: 1 });
});

test("le tableau ciblé garde tous les statuts et l'urgence, sans retour au tri inverse de la colonne ni encadré global", () => {
  const ui = readFileSync(new URL("../app/sanitaire/vaccins/TableauVaccinal.tsx", import.meta.url), "utf8");
  const page = readFileSync(new URL("../app/sanitaire/vaccins/page.tsx", import.meta.url), "utf8");
  const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(ui, /setCibleVide\(filtres\.vide\);setStatuts\(new Set\(\)\);setTri\(null\);setDirectionTri\(null\)/);
  assert.match(ui, /if \(!tri \|\| !directionTri \|\| tri\.startsWith\("vaccin:"\)\)/);
  assert.doesNotMatch(ui, /comparerEcheanceVaccinale/);
  assert.match(ui, /setDirectionTri\(dejaSelectionne \? null : "asc"\)/);
  assert.match(ui, /if \(blocsAffiches\.length !== 1\) return null/);
  assert.doesNotMatch(page, /<AlerteVaccinale\b/);
  assert.match(page, /<TableauVaccinal alertesVaccinales=/);
  assert.match(home, /<AlerteVaccinale\b/);
});

test("la vérification d'un ancien acte ne se mélange jamais au retard actuel",()=>{
 const vide:CelluleVaccinaleTri={statut:"VIDE",date:null,aValider:true};
 const archive:AlerteVaccinaleTri={motif:"VELAGE_SANS_TRACE",limite:"2026-09-01",velage:"2026-09-30"};
 const courant:AlerteVaccinaleTri={motif:"RETARD",limite:"2027-01-05",velage:null};
 const priorites=[prioriteVaccinaleLigne([vide],[archive],referenceTri),prioriteVaccinaleLigne([vide],[courant],referenceTri)];
 assert.ok(comparerUrgenceVaccinaleLigne(priorites[1],priorites[0])<0);
 assert.deepEqual(resumerPrioritesVaccinales(priorites,referenceTri),{enRetard:1,finProche:0,aFaire:0,bientot:0,aPrevoir:0,aVerifier:1});
});
test("un contrôle redondant est supprimé seulement lorsque la fenêtre visible concorde",()=>{
 const c=celluleTri("A_FAIRE","2026-11-04","2027-01-12");
 const alerte:AlerteVaccinaleTri={motif:"TRACE_MANQUANTE",limite:"2027-01-12",velage:null};
 assert.equal(alerteDejaPresentee(alerte,[c]),true);
 assert.equal(alerteDejaPresentee({...alerte,limite:"2027-01-11"},[c]),false);
 assert.equal(alerteDejaPresentee(alerte,[{...c,aValider:true}]),false);
 assert.equal(alerteDejaPresentee({...alerte,motif:"VELAGE_SANS_TRACE",velage:"2027-01-10"},[c]),false);
 assert.equal(finFenetreProche("A_FAIRE","2027-01-12","2027-01-10"),true);
 assert.equal(finFenetreProche("A_FAIRE","2027-01-15","2027-01-10"),false);
});
