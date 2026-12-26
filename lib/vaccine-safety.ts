import type { AnimalGrille, BlocVaccinGrille, EtapeGrille, LigneGrille, ProtocoleGrille } from './vaccine-grid.ts';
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
type ProduitControle = 'Cryptium' | 'Rotavec';
const produit = (nom: string): ProduitControle | null => {
  const comparable = nomVaccinComparable(nom);
  const cryptium = /\bCRYPTIUM\b/.test(comparable);
  const rotavec = /\bROTAVEC\b/.test(comparable);
  // Un libellé combiné ou le terme « CRYPTO » (maladie) ne prouve pas un produit.
  if (cryptium && rotavec || rotavec && /\bCRYPTO\b/.test(comparable)) return null;
  return cryptium ? 'Cryptium' : rotavec ? 'Rotavec' : null;
};
const medicamentsEtape = (e:EtapeGrille) => {
  const lies = e.medicaments.map(({medicament})=>medicament);
  return e.medicamentId && e.medicamentNom && !lies.some(m=>m.id===e.medicamentId)
    ? [...lies,{id:e.medicamentId,nom:e.medicamentNom}] : lies;
};

/** Seule une identification par médicament est probante. Un nom ancien de protocole
 * n'est pas un médicament : « CRYPTO | ROTAVEC » peut encore désigner Cryptium seul. */
function ciblesPrevelage(protocoles: readonly ProtocoleGrille[]) {
  const parId = new Map<string, Set<ProduitControle>>();
  const idsConnus = new Set<string>();
  for(const p of protocoles) for(const e of p.etapes) for(const m of medicamentsEtape(e)) {
    idsConnus.add(m.id);
    const nom=produit(m.nom);
    if(nom) {
      const noms=parId.get(m.id)??new Set<ProduitControle>();
      noms.add(nom);parId.set(m.id,noms);
    }
  }
  const produitId = (id:string|null|undefined):ProduitControle|null => {
    const noms=id?parId.get(id):undefined;
    return noms?.size===1?[...noms][0]:null;
  };
  const produitEtape = (e:EtapeGrille):ProduitControle|null => {
    if(e.medicamentId && idsConnus.has(e.medicamentId)) return produitId(e.medicamentId);
    if(e.medicamentNom && !e.medicaments.length) return produit(e.medicamentNom);
    const noms=new Set(medicamentsEtape(e).map(m=>produitId(m.id)).filter((nom):nom is ProduitControle=>nom!==null));
    // Plusieurs médicaments alternatifs dans une même étape sans choix explicite
    // ne prouvent pas qu'il faut contrôler une administration de chacun.
    return noms.size===1?[...noms][0]:null;
  };
  const cibles=protocoles.flatMap(p=>{
    const config=lireConfigurationQuestionnaire(p.configurationQuestionnaireJson);
    const produitConfig=produitId(config?.medicamentId);
    const noms=new Set(p.etapes.map(produitEtape).filter((nom):nom is ProduitControle=>nom!==null));
    if(produitConfig)noms.add(produitConfig);
    const aDesMedicaments=!!config || p.etapes.some(e=>!!e.medicamentId || !!e.medicamentNom || e.medicaments.length>0);
    const fallback=!aDesMedicaments?produit(p.label+' '+p.nom):null;
    if(fallback)noms.add(fallback);
    return [...noms].map(nom=>{
      const etapes=p.etapes.filter(e=>produitEtape(e)===nom || nom===fallback);
      const sousProtocole={...p,configurationQuestionnaireJson:produitConfig===nom?p.configurationQuestionnaireJson??null:null,etapes};
      // La compatibilité dose unique Rotavec ne doit JAMAIS agir sur Cryptium
      // seulement parce que le vieux libellé du protocole contient « ROTAVEC ».
      const specifique=nom==='Rotavec'?rotavecUneDoseParGestation({...sousProtocole,nom,label:nom}):sousProtocole;
      return {p:specifique,nom};
    });
  });
  return {cibles, produitActe:(a:AnimalGrille['actes'][number])=>{
    if(a.medicamentId && idsConnus.has(a.medicamentId)) return produitId(a.medicamentId);
    return produit(a.vaccin);
  }};
}

/** Contrôle de traces uniquement, indépendant du calcul de l'étape et des anciens rattachements.
 * Ne déclare jamais une vache protégée ni une injection à effectuer. */
export function controlerTracesPrevelage(animaux: readonly AnimalGrille[], protocoles: readonly ProtocoleGrille[], velages: ReadonlyMap<string, readonly VelageControle[]>, now = new Date()): AlerteVaccinale[] {
  const aujourdHui = jour(now);
  const alertes: AlerteVaccinale[] = [];
  const {cibles,produitActe}=ciblesPrevelage(protocoles);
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
      const actes = animal.actes.filter(a=>a.statut==='FAIT'&&produitActe(a)===nom&&jour(a.date)<=finObservation);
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
    if(jour(a.dateMin)>aujourdHui||restant>3||a.sansDateLimite&&restant>=0)return [];
    return [{animalId:a.animalId,nutrav:a.nutrav,nom:a.nom,vaccin:produit(a.medicamentNom)??a.medicamentNom,motif:(restant<0?'RETARD':'FIN_PROCHE') as AlerteVaccinale['motif'],limite,velage:null,detail:restant<0?(a.sansDateLimite?'Âge minimum atteint · en retard depuis la date de départ':'Fenêtre dépassée · vérifier avant toute administration'):'Fin de fenêtre dans 3 jours ou moins'}];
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
