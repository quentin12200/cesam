import type { AnimalGrille, BlocVaccinGrille, LigneGrille, ProtocoleGrille } from './vaccine-grid.ts';
import { extraireActionsPrevues } from './vaccine-grid.ts';
import { calculerFenetreEtape } from './vaccine-planner.ts';
import { fenetreRegleQuestionnaire, lireConfigurationQuestionnaire } from './vaccine-protocol-questionnaire.ts';
import { rotavecUneDoseParGestation } from './rotavec-cycle.ts';
import { nomVaccinComparable } from './vaccine-history.ts';

// Début de la campagne actuelle contrôlée : les archives importées antérieures ne sont pas
// assimilées à des oublis de vaccination. Les vêlages suivants restent dans ce contrôle.
export const DEBUT_CONTROLE_VELAGES = new Date('2026-09-01T00:00:00Z');
export type VelageControle = { date: Date; gestation: { id: string; dateVelagePrevue: Date | null; saillie: {date: Date} } | null };
export type AlerteVaccinale = { animalId: string; nutrav: string; nom: string | null; vaccin: string; motif: 'RETARD' | 'FIN_PROCHE' | 'VELAGE_SANS_TRACE' | 'HORS_FENETRE' | 'TRACE_MANQUANTE' | 'A_VERIFIER' | 'A_PREVOIR'; debut?: string; limite: string | null; velage: string | null; detail: string };
const jour = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(d);
const ecart = (a: string,b: string) => (Date.parse(a)-Date.parse(b))/86400000;
const produit = (nom: string) => /\bCRYPTIUM\b/.test(nomVaccinComparable(nom)) ? 'Cryptium' : /\bROTAVEC\b/.test(nomVaccinComparable(nom)) ? 'Rotavec' : null;

/** Contrôle de traces uniquement, indépendant du calcul de l'étape et des anciens rattachements.
 * Ne déclare jamais une vache protégée ni une injection à effectuer. */
export function controlerTracesPrevelage(animaux: readonly AnimalGrille[], protocoles: readonly ProtocoleGrille[], velages: ReadonlyMap<string, readonly VelageControle[]>, now = new Date()): AlerteVaccinale[] {
  const aujourdHui = jour(now);
  const alertes: AlerteVaccinale[] = [];
  const cibles = protocoles.map(p=>rotavecUneDoseParGestation({...p, configurationQuestionnaireJson:p.configurationQuestionnaireJson??null, etapes:[...p.etapes]})).flatMap(p => {
    const nom = produit(p.label) ?? produit(p.nom) ?? p.etapes.map(e=>produit(e.medicamentNom??'')).find(Boolean);
    return nom ? [{p,nom}] : [];
  });
  for (const animal of animaux) {
    if (animal.sexe !== 'F') continue;
    const cycles: {terme: Date; saillie: Date|null; velage: Date|null}[]=[];
    if (animal.gestationId && animal.dateVelagePrevueIso && animal.categorie !== 'ENGRAISSEMENT') cycles.push({terme:new Date(animal.dateVelagePrevueIso), saillie:animal.dateSaillieCouranteIso?new Date(animal.dateSaillieCouranteIso):null, velage:null});
    for (const v of velages.get(animal.id)??[]) {
      if (v.date < DEBUT_CONTROLE_VELAGES || jour(v.date)>aujourdHui) continue;
      cycles.push({terme:v.gestation?.dateVelagePrevue??v.date, saillie:v.gestation?.saillie.date??null, velage:v.date});
    }
    for (const cycle of cycles) for(const {p,nom} of cibles) {
      if (!Number.isFinite(cycle.terme.getTime())) continue;
      const config = lireConfigurationQuestionnaire(p.configurationQuestionnaireJson);
      const regle = config?.entretien.actif && config.entretien.calendrier.type==='AVANT_VELAGE' ? config.entretien.calendrier
        : config?.demarrage.type==='DOSE_UNIQUE' ? config.demarrage.calendrier : config?.demarrage.calendrierPrimo;
      const etape = p.etapes.find(e=>e.reference==='VELAGE'&&e.cycle==='ENTRETIEN')??p.etapes.find(e=>e.reference==='VELAGE');
      const fenetre = regle?.type==='AVANT_VELAGE' ? fenetreRegleQuestionnaire(regle,new Date(animal.danaisIso),cycle.terme,now)
        : etape ? calculerFenetreEtape({etape,dateNaissance:new Date(animal.danaisIso),dateVelagePrevue:cycle.terme}) : null;
      if (!fenetre) continue;
      const debut=jour(fenetre.debut), limite=jour(fenetre.fin), dateVelage=cycle.velage?jour(cycle.velage):null;
      const finObservation=dateVelage??aujourdHui;
      const ids = new Set(p.etapes.flatMap(e=>e.medicaments.filter(m=>produit(m.medicament.nom)===nom).map(m=>m.medicament.id)));
      const actes = animal.actes.filter(a=>a.statut==='FAIT'&&(a.medicamentId&&ids.has(a.medicamentId)||produit(a.vaccin)===nom)&&jour(a.date)<=finObservation);
      const dansFenetre = actes.some(a=>jour(a.date)>=debut&&jour(a.date)<=limite);
      if (dansFenetre) continue;
      const horsFenetre=actes.some(a=>jour(a.date)>= (cycle.saillie?jour(cycle.saillie):debut));
      const restant=ecart(limite,aujourdHui);
      const motif = !dateVelage && aujourdHui<debut ? 'A_PREVOIR' : dateVelage ? (horsFenetre?'HORS_FENETRE':'VELAGE_SANS_TRACE') : horsFenetre ? 'HORS_FENETRE' : restant<0?'RETARD':restant<=3?'FIN_PROCHE':'TRACE_MANQUANTE';
      alertes.push({animalId:animal.id,nutrav:animal.nutrav,nom:animal.nom,vaccin:nom,motif,debut,limite,velage:dateVelage,detail:horsFenetre?'Trace enregistrée hors fenêtre de référence · vérifier':dateVelage?'Aucune trace retrouvée avant le vêlage dans la fenêtre de référence':'Aucune trace retrouvée dans la fenêtre de référence'});
    }
  }
  // Un même produit peut figurer dans plusieurs anciens protocoles actifs.
  return [...new Map(alertes.map(a=>[`${a.animalId}|${a.vaccin}|${a.velage??'cours'}`,a])).values()];
}

/** Tous les vaccins, y compris les premières doses : rouge dès les trois derniers jours,
 * puis à vérifier sans limite de temps tant que l'échéance reste non justifiée. */
export function controlerEcheancesVaccinales(grille:{blocs:BlocVaccinGrille[];lignes:LigneGrille[]}, now = new Date()): AlerteVaccinale[] {
  const aujourdHui=jour(now);
  const alertes: AlerteVaccinale[] = extraireActionsPrevues(grille).flatMap(a=>{
    const limite=jour(a.dateMax), restant=ecart(limite,aujourdHui);
    if(jour(a.dateMin)>aujourdHui||restant>3)return [];
    return [{animalId:a.animalId,nutrav:a.nutrav,nom:a.nom,vaccin:produit(a.medicamentNom)??a.medicamentNom,motif:(restant<0?'RETARD':'FIN_PROCHE') as AlerteVaccinale['motif'],limite,velage:null,detail:restant<0?'Fenêtre dépassée · vérifier avant toute administration':'Fin de fenêtre dans 3 jours ou moins'}];
  });
  // Un âge maximum dépassé n'autorise pas de vaccination tardive ; il signale un écart
  // au programme, conservé dans le même tableau, sans créer de séance.
  for(const l of grille.lignes) for(const b of grille.blocs) for(const e of b.sousColonnes){
    const c=l.cellules[e.id];
    if(c?.horsProgramme && !c.actes.length && !b.protocoleLieAuVelage) alertes.push({animalId:l.animalId,nutrav:l.nutrav,nom:l.nom,vaccin:produit(b.nom)??b.nom,motif:'A_VERIFIER',limite:null,velage:null,detail:'Âge limite dépassé sans acte reconnu · contrôler le programme'});
  }
  return alertes;
}
export function reunirAlertesVaccinales(prevelage: AlerteVaccinale[], echeances: AlerteVaccinale[]): AlerteVaccinale[] {
  const rang = (a:AlerteVaccinale) => a.motif==='A_PREVOIR'?3:a.motif==='TRACE_MANQUANTE'?2:a.motif==='FIN_PROCHE'?1:0;
  const resultat = new Map<string,AlerteVaccinale>();
  for (const a of [...prevelage,...echeances]) {
    const cle=`${a.animalId}|${a.vaccin}|${a.velage??'cours'}`;
    const precedent=resultat.get(cle);
    if(!precedent||rang(a)<rang(precedent))resultat.set(cle,a);
  }
  return [...resultat.values()].sort((a,b)=>rang(a)-rang(b)||(a.limite??'').localeCompare(b.limite??'')||a.nutrav.localeCompare(b.nutrav));
}
