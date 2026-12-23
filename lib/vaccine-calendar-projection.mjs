// Projection pure pour l'agenda VACCINS. Ne lit ni n'écrit Google, ni Prisma.
// Le serveur ne doit appeler cette fonction qu'après avoir chargé un instantané
// complet de la grille vaccinale et de ses décisions d'annulation/report.
export const SOURCE_VACCINS = "cesam-vaccins-v1";
const paris = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

function jourParis(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) throw new Error("Date vaccinale invalide");
  const p = Object.fromEntries(paris.formatToParts(d).map(({ type, value }) => [type, value]));
  return p.year + "-" + p.month + "-" + p.day;
}

function validerJour(jour) {
  if (typeof jour !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(jour)) throw new Error("Jour invalide");
  const d = new Date(jour + "T00:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== jour) throw new Error("Jour invalide");
  return jour;
}

function lendemain(jour) {
  return new Date(Date.parse(validerJour(jour) + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);
}

function comparable(nom) {
  return nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

function famillePreVelage(nom) {
  const n = comparable(nom);
  if (/\bROTAVEC\b/.test(n)) return "Rotavec";
  if (/\b(?:CRYPTIUM|CRYPTO)\b/.test(n)) return "Cryptium";
  return null;
}

function estRappel(action) {
  return action.typeEtape === "ENTRETIEN" || /\b(?:RAPPEL|PRIMO\s*2)\b/.test(comparable(action.etapeLabel));
}

function differenceJour(terme, limite) {
  return (Date.parse(terme + "T00:00:00Z") - Date.parse(limite + "T00:00:00Z")) / 86_400_000;
}

function numTrie(numeros) {
  return [...numeros].sort((a,b) => a.localeCompare(b,"fr",{numeric:true}));
}

function evenement(cle, titre, description, date) {
  return { source: SOURCE_VACCINS, cle, titre, description, debut: date, finExclusive: lendemain(date) };
}

/**
 * @param {readonly import("./vaccine-agenda").ActionAgenda[]} actions - instantané complet des actions prévues issues de extraireActionsPrevues
 * @param {(action: import("./vaccine-agenda").ActionAgenda) => ({statut:"ACTIVE"}|{statut:"ANNULEE"}|{statut:"REPORTEE", jusquAu:string})} decisionPour - obligatoire, issue des décisions connues du serveur ; ne pas ignorer les annulations locales
 * @returns {Array<{source:string,cle:string,titre:string,description:string,debut:string,finExclusive:string}>}
 */
export function projeterAgendaVaccins(actions, decisionPour) {
  if (typeof decisionPour !== "function") throw new Error("Décisions vaccinales requises");
  const rappels = new Map();
  const limites = new Map();
  for (const a of actions) {
    // Une opération déjà faite n'est pas une action prévue ; ce garde-fou évite une importation imprudente.
    if (!["PREVU","BIENTOT","A_FAIRE","EN_RETARD"].includes(a.statut)) continue;
    const famille = a.dateVelageReference ? famillePreVelage(a.medicamentNom) : null;
    const rappel = estRappel(a);
    if (!famille && !rappel) continue;
    const decision = decisionPour(a);
    if (!decision || !["ACTIVE","ANNULEE","REPORTEE"].includes(decision.statut)) throw new Error("Décision vaccinale manquante ou inconnue");
    if (decision.statut === "ANNULEE") continue;
    const debut = jourParis(a.dateMin);
    const fin = jourParis(a.dateMax);
    if (debut > fin) throw new Error("Fenêtre vaccinale inversée");
    const report = decision.statut === "REPORTEE" ? validerJour(decision.jusquAu) : null;
    // Le report décale la présentation du rappel mais ne recalcule ni ne repousse la vraie limite.
    const dateRappel = report && report > debut ? report : debut;
    if (famille) {
      const terme = jourParis(a.dateVelageReference);
      const cle = JSON.stringify([a.animalId, fin]);
      const g = limites.get(cle) ?? { animalId: a.animalId, numero: a.nutrav, date: fin, produits: new Set(), details: new Set() };
      g.produits.add(famille);
      const j = differenceJour(terme, fin);
      const relatif = j >= 0 ? "J−" + j : "J+" + (-j);
      g.details.add(famille + " · " + a.etapeLabel + " : " + relatif + " (vêlage prévu " + terme + ")");
      limites.set(cle, g);
    }
    // Ne pas afficher deux fois la même obligation dans une seule journée.
    if (rappel && !(famille && dateRappel === fin)) {
      const cle = JSON.stringify(["rappel", a.medicamentId ?? comparable(a.medicamentNom), a.protocoleId ?? "", a.etapeId, dateRappel]);
      const g = rappels.get(cle) ?? { cle, vaccin: a.medicamentNom, etape: a.etapeLabel, date: dateRappel, numeros: new Set() };
      g.numeros.add(a.nutrav);
      rappels.set(cle, g);
    }
  }

  const resultats = [...rappels.values()].map(g => {
    const numeros = numTrie(g.numeros);
    const suffixe = numeros.length === 1 ? numeros[0] : numeros.length + " animaux";
    return evenement(g.cle, "Rappel " + g.vaccin + " · " + suffixe, g.etape + "\nAnimaux : " + numeros.join(", "), g.date);
  });
  // Un ou plusieurs produits le même jour = une seule limite par vache.
  // Les indices ordonnés par animal sont stables si le terme bouge : la mise à jour
  // déplace le même événement. Si deux limites fusionnent ou se séparent, le diff
  // annule ou crée les seuls créneaux concernés.
  const parAnimal = new Map();
  for (const g of limites.values()) {
    const rows = parAnimal.get(g.animalId) ?? [];
    rows.push(g);
    parAnimal.set(g.animalId, rows);
  }
  for (const [animalId, rows] of parAnimal) {
    rows.sort((a,b) => a.date.localeCompare(b.date));
    rows.forEach((g,i) => {
      const produits = ["Rotavec","Cryptium"].filter(n => g.produits.has(n));
      resultats.push(evenement(JSON.stringify(["limite",animalId,i]), "Limite " + produits.join(" + ") + " · " + g.numero, [...g.details].sort().join("\n"), g.date));
    });
  }
  return resultats.sort((a,b) => a.debut.localeCompare(b.debut) || a.titre.localeCompare(b.titre,"fr") || a.cle.localeCompare(b.cle));
}

/**
 * Diff sans effets de bord. Le moteur de synchronisation doit d'abord contrôler
 * la complétude/pagination des DEUX instantanés, puis limiter la lecture et toutes
 * les écritures à l'identifiant de l'agenda VACCINS créé pour Césame.
 * @param {readonly ReturnType<typeof projeterAgendaVaccins>[number][]} souhaites
 * @param {readonly (ReturnType<typeof projeterAgendaVaccins>[number]&{id:string})[]} existants
 * @param {boolean} instantanesComplets
 */
export function diffAgendaVaccins(souhaites, existants, instantanesComplets) {
  if (instantanesComplets !== true) throw new Error("Instantané incomplet : synchronisation interdite");
  const attendus = new Map();
  for (const e of souhaites) {
    if (e.source !== SOURCE_VACCINS || attendus.has(e.cle)) throw new Error("Événement source inattendue ou dupliqué");
    attendus.set(e.cle, e);
  }
  const anciens = new Map(), supprimers = [];
  for (const e of existants) {
    if (e.source !== SOURCE_VACCINS) continue; // Ne jamais toucher un événement manuel.
    if (!e.id) throw new Error("Identifiant événement manquant");
    const groupe = anciens.get(e.cle) ?? [];
    groupe.push(e);
    anciens.set(e.cle, groupe);
  }
  const creer = [], modifier = [];
  for (const e of attendus.values()) {
    const groupe = anciens.get(e.cle);
    if (!groupe?.length) { creer.push(e); continue; }
    groupe.sort((a,b) => a.id.localeCompare(b.id));
    const premier = groupe[0];
    // Répare également un doublon hérité, mais seulement s'il a notre marqueur exact.
    for (const duplicata of groupe.slice(1)) supprimers.push(duplicata.id);
    if (["titre","description","debut","finExclusive"].some(k => e[k] !== premier[k])) modifier.push({ id: premier.id, ...e });
    anciens.delete(e.cle);
  }
  for (const groupe of anciens.values()) for (const e of groupe) supprimers.push(e.id);
  return { creer, modifier, supprimer: [...new Set(supprimers)] };
}
