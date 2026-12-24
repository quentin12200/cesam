export const DATE_BUTOIR_SYNEL = "2026-05-01";
const JOUR = 86_400_000;

export function numeroNationalSynel(value) {
  const match = String(value ?? "").trim().toUpperCase().replace(/\s/g, "").match(/^(?:FR)?(\d{10})$/);
  return match ? "FR" + match[1] : null;
}

function dateSynel(value) {
  const input = value.trim();
  const fr = input.match(/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/);
  const iso = fr ? (fr[3].length === 2 ? "20" + fr[3] : fr[3]) + "-" + fr[2] + "-" + fr[1] : input;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const time = Date.parse(iso);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === iso ? iso : null;
}

export function lireVelagesSynel(rows) {
  const entete = rows[0]?.map(value => value.trim().replace(/^\uFEFF/, "").toLowerCase());
  const attendue = ["mere", "date", "veau", "nom", "sexe"];
  if (!entete || attendue.some((col, i) => entete[i] !== col)) {
    throw new Error("Colonnes attendues : mere;date;veau;nom;sexe.");
  }
  const groupes = new Map();
  const erreurs = [];
  let horsPeriode = 0;
  let doublons = 0;
  for (const [index, raw] of rows.slice(1).entries()) {
    const ligne = index + 2;
    const [mereBrute = "", dateBrute = "", veauBrut = "", nomBrut = "", sexeBrut = ""] = raw;
    const mere = numeroNationalSynel(mereBrute);
    const date = dateSynel(dateBrute);
    const veau = numeroNationalSynel(veauBrut);
    const mortNe = /^(FR\s*(?:82)?)?MO$/i.test(veauBrut.trim());
    if (!mere || !date || (!veau && !mortNe) || raw.length !== 5) {
      erreurs.push({ ligne, motif: "Numéro national ou date invalide" });
      continue;
    }
    if (date >= DATE_BUTOIR_SYNEL) {
      horsPeriode++;
      continue;
    }
    const cle = mere + ":" + date;
    if (!groupes.has(cle)) groupes.set(cle, { mere, date, veaux: [] });
    const groupe = groupes.get(cle);
    const nom = nomBrut.trim().slice(0, 80) || null;
    const sexe = /^[MF]$/i.test(sexeBrut.trim()) ? sexeBrut.trim().toUpperCase() : null;
    if (veau && groupe.veaux.some(v => v.national === veau)) {
      doublons++;
      continue;
    }
    groupe.veaux.push({ national: veau, mortNe, nom, sexe });
  }
  return { groupes: [...groupes.values()], erreurs, horsPeriode, doublons };
}

export function preparerVelagesSynel(groupes, animaux, velages) {
  const parNational = new Map();
  const dejaLies = new Map();
  const datesMere = new Map();
  const occurrences = new Map();
  function ajouter(index, cle, valeur) {
    if (!cle) return;
    if (!index.has(cle)) index.set(cle, new Set());
    index.get(cle).add(valeur);
  }
  for (const animal of animaux) {
    const national = numeroNationalSynel(animal.numeroNational) ?? numeroNationalSynel(animal.nunati);
    ajouter(parNational, national, animal);
  }
  for (const velage of velages) {
    ajouter(datesMere, velage.vacheId, velage);
    ajouter(dejaLies, velage.veauId, velage);
    for (const veau of velage.veauxDetails) {
      ajouter(dejaLies, veau.animalId, velage);
      ajouter(dejaLies, numeroNationalSynel(veau.nunati), velage);
    }
  }
  for (const groupe of groupes) {
    for (const veau of groupe.veaux) ajouter(occurrences, veau.national, groupe);
  }
  const resultat = [];
  for (const groupe of groupes) {
    function rendre(etat, motif, extras = {}) {
      resultat.push({ ...groupe, etat, motif, ...extras });
    }
    const meres = [...(parNational.get(groupe.mere) ?? [])];
    const mere = meres[0];
    if (meres.length !== 1 || mere.sexbov !== "F") {
      rendre("a_verifier", "Mère absente ou identification ambiguë");
      continue;
    }
    if (groupe.veaux.length > 2 || groupe.veaux.filter(v => !v.national).length > 1 ||
        groupe.veaux.some(v => (occurrences.get(v.national)?.size ?? 0) > 1)) {
      rendre("a_verifier", "Déclarations multiples ou incompatibles");
      continue;
    }
    const veauxResolus = groupe.veaux.map(veau => {
      const fiches = [...(parNational.get(veau.national) ?? [])];
      return { ...veau, fiche: fiches[0], ambigu: fiches.length > 1 };
    });
    if (veauxResolus.some(v => v.ambigu || (v.fiche &&
        (v.fiche.id === mere.id || (v.fiche.mereId && v.fiche.mereId !== mere.id))))) {
      rendre("a_verifier", "Fiche veau ambiguë ou liée à une autre mère");
      continue;
    }
    const deja = veauxResolus.map(v => new Set([
      ...(dejaLies.get(v.national) ?? []), ...(dejaLies.get(v.fiche?.id) ?? []),
    ]));
    const liens = new Set(deja.flatMap(set => [...set]));
    if (liens.size > 0) {
      if (liens.size === 1 && [...liens][0].vacheId === mere.id && deja.every(set => set.size === 1)) {
        rendre("deja_present", "Veau déjà rattaché à un vêlage CESAM");
      } else {
        rendre("a_verifier", "Le vêlage existant ne correspond qu’en partie");
      }
      continue;
    }
    const datesFiches = new Set(veauxResolus.flatMap(v => v.fiche ? [v.fiche.danais.toISOString().slice(0, 10)] : []));
    const date = [...datesFiches][0] ?? groupe.date;
    const historique = [...(datesMere.get(mere.id) ?? [])];
    if (historique.some(v => v.id === "synel-" + mere.id + "-" + date)) {
      rendre("deja_present", "Vêlage déjà importé depuis Synel");
      continue;
    }
    if (historique.some(v => v.date.toISOString().slice(0, 10) === date)) {
      rendre("a_verifier", "Un vêlage existe déjà à cette date");
      continue;
    }
    const proche = historique.some(v => Math.abs(Date.parse(date) - Date.parse(v.date.toISOString().slice(0, 10))) < 90 * JOUR);
    if (datesFiches.size > 1 || date >= DATE_BUTOIR_SYNEL || proche ||
        date <= mere.danais.toISOString().slice(0, 10)) {
      rendre("a_verifier", "Date incompatible ou vêlage proche déjà enregistré");
      continue;
    }
    rendre("a_ajouter", datesFiches.size ? "Date de naissance CESAM reprise" : "Date déclarée dans Synel", {
      dateRetenue: date,
      mereId: mere.id,
      nomMere: mere.nobovi ?? mere.nutrav,
      dateSource: datesFiches.size ? "CESAM" : "Synel",
      veaux: veauxResolus.map(v => ({
        national: v.national,
        animalId: v.fiche?.id ?? null,
        nutrav: v.fiche?.nutrav ?? null,
        nom: v.fiche?.nobovi ?? v.nom,
        sexe: v.fiche?.sexbov ?? v.sexe,
        statut: v.mortNe ? "MORT_NE" : "INCONNU",
      })),
    });
    ajouter(datesMere, mere.id, { date: new Date(date) });
  }
  return resultat;
}

export function proposerMeresArchivesSynel(groupes, animaux) {
  const identifiants = new Set(animaux.flatMap(a=>[
    numeroNationalSynel(a.numeroNational), numeroNationalSynel(a.nunati),
  ]).filter(Boolean));
  const travailOccupe = new Set(animaux.map(a=>a.nutrav));
  const meres = new Set(groupes.map(groupe=>groupe.mere));
  const naissances = new Map();
  for (const groupe of groupes) {
    for (const veau of groupe.veaux) {
      if (!veau.national || !meres.has(veau.national)) continue;
      if (!naissances.has(veau.national)) naissances.set(veau.national, []);
      naissances.get(veau.national).push({ ...veau, date: groupe.date });
    }
  }
  const courts = new Map();
  for (const mere of meres) {
    const travail = mere.slice(-4);
    courts.set(travail,(courts.get(travail)??0)+1);
  }
  const propositions = [];
  const motifs = new Map();
  for (const mere of meres) {
    if (identifiants.has(mere)) continue;
    const nutrav = mere.slice(-4);
    const preuves = naissances.get(mere) ?? [];
    const naissance = preuves[0];
    if (preuves.length !== 1 || naissance.sexe !== "F" || naissance.mortNe ||
        groupes.some(groupe=>groupe.mere===mere && groupe.date<=naissance.date)) {
      motifs.set(mere, "Naissance de la mère non documentée ou incohérente");
      continue;
    }
    if (travailOccupe.has(nutrav) || courts.get(nutrav) !== 1) {
      motifs.set(mere, "Numéro de travail déjà utilisé ou ambigu");
      continue;
    }
    propositions.push({
      id: "archive-synel-" + mere,
      numeroNational: mere,
      nunati: mere,
      nutrav,
      nobovi: naissance.nom && naissance.nom !== "-" ? naissance.nom : null,
      sexbov: "F",
      danais: new Date(naissance.date),
      mereId: null,
    });
  }
  return { propositions, motifs };
}

/** Lecture séparée du Livre des Bovins exporté en CSV par Césame.
 *  Les identités servent uniquement de preuve : aucune correction des fiches existantes. */
export function lireLivreBovinsSynel(rows) {
  const champs = ["numero_national", "numero_travail", "nom", "sexe",
    "date_naissance_synel", "date_sortie_synel", "statut_synel"];
  const header = rows[0]?.map(v => String(v).trim().replace(/^\uFEFF/, "").toLowerCase()) ?? [];
  if (new Set(header).size !== header.length || champs.some(c => !header.includes(c))) {
    throw new Error("Colonnes du Livre des Bovins manquantes ou en double.");
  }
  const identites = new Map(), doublons = new Set(), erreurs = [];
  for (const [i, row] of rows.slice(1).entries()) {
    const get = c => String(row[header.indexOf(c)] ?? "").trim();
    const national = numeroNationalSynel(get("numero_national"));
    const naissance = dateSynel(get("date_naissance_synel"));
    const sortie = get("date_sortie_synel") ? dateSynel(get("date_sortie_synel")) : null;
    const travail = get("numero_travail");
    const sexe = get("sexe").toUpperCase();
    const statut = get("statut_synel");
    if (national) {
      if (identites.has(national) || doublons.has(national)) {
        identites.delete(national);
        doublons.add(national);
        erreurs.push({ ligne: i + 2, motif: "Numéro national en double dans le Livre" });
        continue;
      }
    }
    if (!national || !naissance || !/^[MF]$/.test(sexe) ||
        !["present", "sorti"].includes(statut) ||
        (statut === "sorti" && (!sortie || sortie < naissance)) ||
        (statut === "present" && get("date_sortie_synel"))) {
      erreurs.push({ ligne: i + 2, motif: "Identité, sexe, naissance ou sortie non documentée" });
      // Une ligne invalide portant une identité ne doit pas laisser passer une autre ligne du même numéro.
      if (national) doublons.add(national);
      continue;
    }
    identites.set(national, { national, travail, nom: get("nom").slice(0, 80) || null,
      sexe, naissance, sortie, statut });
  }
  for (const national of doublons) identites.delete(national);
  return { identites, erreurs };
}

/** Rapprochement conservateur. Un numéro de travail réutilisé n'est jamais réattribué. */
export function proposerArchivesLivreSynel(livre, animaux, groupes, { seulementMeres = true } = {}) {
  const identifiants = new Set(animaux.flatMap(a => [
    numeroNationalSynel(a.numeroNational), numeroNationalSynel(a.nunati),
  ]).filter(Boolean));
  const travailOccupe = new Set(animaux.map(a => String(a.nutrav ?? "").trim()).filter(Boolean));
  const meres = new Set(groupes.map(g => g.mere));
  const cibles = seulementMeres
    ? [...meres] : [...livre.identites.keys()];
  const candidats = [], motifs = new Map();
  let dejaPresents = 0;
  for (const national of cibles) {
    if (identifiants.has(national)) { dejaPresents++; continue; }
    const a = livre.identites.get(national);
    if (!a) { motifs.set(national, "Identité absente ou ambiguë dans le Livre des Bovins"); continue; }
    if (a.statut !== "sorti" || !a.sortie) {
      motifs.set(national, "Animal non déclaré sorti dans le Livre");
      continue;
    }
    if (a.nom === "MORT NE" || !/^\d{4}$/.test(a.travail)) {
      motifs.set(national, "Numéro de travail non documenté ou mort-né");
      continue;
    }
    if (meres.has(national) && a.sexe !== "F") {
      motifs.set(national, "Sexe de la mère incompatible"); continue;
    }
    if (meres.has(national) && !groupes.some(g => g.mere === national &&
          g.date > a.naissance && g.date <= a.sortie)) {
      motifs.set(national, "Aucun vêlage compatible avec la naissance et la sortie documentées"); continue;
    }
    if (travailOccupe.has(a.travail)) {
      motifs.set(national, "Numéro de travail déjà utilisé"); continue;
    }
    candidats.push(a);
  }
  const courts = new Map();
  for (const a of candidats) courts.set(a.travail, (courts.get(a.travail) ?? 0) + 1);
  const propositions = [];
  for (const a of candidats) {
    if (courts.get(a.travail) !== 1) {
      motifs.set(a.national, "Numéro de travail partagé par plusieurs animaux historiques");
      continue;
    }
    propositions.push({
      id: "archive-synel-" + a.national,
      numeroNational: a.national,
      nunati: a.national,
      nutrav: a.travail,
      nobovi: a.nom,
      sexbov: a.sexe,
      danais: new Date(a.naissance),
      mereId: null,
    });
  }
  return { propositions, motifs, dejaPresents };
}
