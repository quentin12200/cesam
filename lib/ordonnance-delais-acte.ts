import { variantesNumeroOrdonnance } from "./ordonnance-collage.ts";
import { ordonnanceCompatibleDate } from "./vaccine-prescription-date.ts";
import { delaiSaisi, delaisInconnus, type TraitementDelaiInput } from "./withdrawal.ts";

type Acte = TraitementDelaiInput & { medicamentId: string | null; ordonnanceId: string | null; ordonnanceNumero: string | null; statut: string };
type Ligne = {
  medicamentId: string;
  statutCorrespondance: string;
  delaiAttenteViande: number | null;
  delaiAttenteAbats: number | null;
  delaiAttenteLait: number | null;
  ordonnance: { id: string; numero: string | null; date: Date; dateDelivrance: Date | null; statut: string };
};
export type PropositionDelaisActe = {
  ordonnanceId: string;
  numero: string | null;
  date: string;
  rattacher: boolean;
  viande: number | null;
  lait: number | null;
};

export function proposerDelaisOrdonnanceActe(acte: Acte, lignes: readonly Ligne[]): PropositionDelaisActe | null {
  if (!acte.medicamentId || !["TERMINE", "EN_COURS"].includes(acte.statut)) return null;
  const numero = acte.ordonnanceNumero ? variantesNumeroOrdonnance(acte.ordonnanceNumero) : null;
  const compatibles = lignes.filter(l => l.medicamentId === acte.medicamentId
    && (!acte.ordonnanceId || l.ordonnance.id === acte.ordonnanceId)
    && (!numero || l.ordonnance.numero !== null && numero.includes(l.ordonnance.numero))
    && l.ordonnance.statut === "VALIDE"
    && ordonnanceCompatibleDate(l.ordonnance.date, acte.dateDebut)
    && (!l.ordonnance.dateDelivrance || ordonnanceCompatibleDate(l.ordonnance.dateDelivrance, acte.dateDebut)));
  if (compatibles.length !== 1) return null;
  const [ligne] = compatibles;
  if (ligne.statutCorrespondance !== "matched") return null;
  const manque = delaisInconnus(acte);
  // Ne rien déduire d'un délai vide. La colonne viande n'écrase pas une
  // distinction viande/abats explicite que l'acte ne sait pas représenter.
  const viande = manque.viande && acte.delaiAttenteViandeJ == null && delaiSaisi(ligne.delaiAttenteViande)
    && (ligne.delaiAttenteAbats == null || ligne.delaiAttenteAbats === ligne.delaiAttenteViande) ? ligne.delaiAttenteViande : null;
  const lait = manque.lait && acte.delaiAttenteLaitJ == null && delaiSaisi(ligne.delaiAttenteLait) ? ligne.delaiAttenteLait : null;
  if (viande === null && lait === null) return null;
  return { ordonnanceId: ligne.ordonnance.id, numero: ligne.ordonnance.numero,
    date: ligne.ordonnance.date.toISOString(), rattacher: !acte.ordonnanceId, viande, lait };
}
