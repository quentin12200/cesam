type DelaiReference = {
 statut: string;
 voie: string | null;
 agePoidsConcerne?: string | null;
 delaiAttenteViandeJ: number | null;
 delaiAttenteLaitTraites: number | null;
};
export type MedicamentDelais = {
 voie?: string | null;
 temporaire?: boolean;
 delaiAttenteViandeJ?: number | null;
 delaiAttenteLaitJ?: number | null;
 preconisations?: DelaiReference[];
};
export type DelaisRepris = {
 viande: number | null;
 lait: number | null;
 laitTraites: number | null;
 conflit: boolean;
 sourceReference: boolean;
};

function valeur(v: number | null | undefined): number | null {
 return typeof v === "number" && Number.isSafeInteger(v) && v >= -1 ? v : null;
}
function cleVoie(v?: string | null): string {
 return (v ?? "").trim().toUpperCase();
}

/** Resolve one common display/save value without changing the catalog.
 * References must be validated, unambiguous and match the actual route.
 * Milk withdrawals in positive numbers of milkings cannot be converted to days.
 */
export function resoudreDelaisMedicament(m: MedicamentDelais, voie?: string | null): DelaisRepris {
 const viandeFiche = valeur(m.delaiAttenteViandeJ);
 const laitFiche = valeur(m.delaiAttenteLaitJ);
 const voieActuelle = cleVoie(voie ?? m.voie);
 const candidats = (m.preconisations ?? []).filter(p => ["VALIDE","A_VERIFIER","IMPORTE"].includes(p.statut) &&
   voieActuelle && (!cleVoie(p.voie) || cleVoie(p.voie) === voieActuelle));
 const reference = !m.temporaire && candidats.length === 1 && candidats[0].statut === "VALIDE" &&
   cleVoie(candidats[0].voie) === voieActuelle && !candidats[0].agePoidsConcerne?.trim() ? candidats[0] : undefined;
 const viandeRef = valeur(reference?.delaiAttenteViandeJ);
 const laitTraites = valeur(reference?.delaiAttenteLaitTraites);
 // Zero milkings means zero waiting time; positive numbers stay in milkings.
 const laitRef = laitTraites === 0 || laitTraites === -1 ? laitTraites : null;
 let conflit = false;
 function concilier(fiche:number|null, ref:number|null):number|null {
   if (fiche !== null && ref !== null && fiche !== ref) {
     conflit = true;
     return fiche === -1 || ref === -1 ? -1 : null;
   }
   return fiche ?? ref;
 }
 const viande = concilier(viandeFiche, viandeRef);
 const lait = concilier(laitFiche, laitRef);
 return { viande, lait, laitTraites, conflit,
   sourceReference: (viandeFiche === null && viandeRef !== null) || (laitFiche === null && laitRef !== null) };
}
