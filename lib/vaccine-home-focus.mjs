/** Raccourcis de la V4 : mêmes règles d'affichage, sans modifier le protocole. */
export function echeanceDateeVaccin(a) {
  const jour = Math.max(0, a.rappel || a.sansDateLimite ? a.debut : a.fin);
  if (jour > 13) return null;
  const retard = a.fin < 0;
  const libelle = retard ? (a.sansDateLimite ? "En retard" : "Fenêtre dépassée · à vérifier") : a.sansDateLimite ? "Prêt" : a.rappel ? (a.debut < 0 ? "Rappel à faire" : "Rappel prévu") : "Fin de fenêtre";
  return {jour, retard, libelle};
}

export function correspondFocusVaccin(a, focus) {
  if (focus.vaccin && focus.vaccin !== a.vaccin) return false;
  switch (focus.type) {
    case "all": return true;
    case "historique": return false;
    case "aujourdhui": return echeanceDateeVaccin(a)?.jour === 0 || (a.lieVelage && a.debut <= 0 && a.fin >= 0);
    case "jour": {
      const e = echeanceDateeVaccin(a);
      return !!e && e.jour === focus.jour && (!focus.libelle || e.libelle === focus.libelle);
    }
    case "RAPPEL_RETARD": return a.fin < 0 && a.debut <= 0;
    case "RAPPEL": return a.rappel && a.fin >= 0 && a.debut <= 7 && Math.max(0, a.debut) === focus.jour;
    case "PRETS": return !a.rappel && a.debut <= 0 && a.fin >= 0;
    case "FIN_PROCHE": return !a.sansDateLimite && !a.rappel && a.debut <= 0 && a.fin >= 0 && a.fin <= 3;
    default: return false;
  }
}

export function lienFocusVaccin(focus) {
  const p = new URLSearchParams({origine:"accueil-v4",focus:focus.type});
  if (focus.vaccin) p.set("vaccin",focus.vaccin);
  if (focus.jour !== undefined) p.set("jour",String(focus.jour));
  if (focus.libelle) p.set("echeance",focus.libelle);
  p.set("returnTo","/accueil-v4");
  return "/sanitaire/vaccins?" + p.toString();
}
