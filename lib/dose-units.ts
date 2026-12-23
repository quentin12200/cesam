export const DOSE_UNITS = ["ml","mg","g","kg","L","bolus","dose","comprimé","sachet","UI","seringue","ampoule","goutte"] as const;
export function normaliserUniteDose(raw: string | null | undefined): string {
 const key = (raw ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const aliases: Record<string,string> = {cc:"ml","cm3":"ml","cm³":"ml",millilitre:"ml",millilitres:"ml",l:"L",litre:"L",litres:"L",cp:"comprimé",comprime:"comprimé",comprimes:"comprimé",ui:"UI",iu:"UI",doses:"dose",sachets:"sachet",seringues:"seringue",ampoules:"ampoule",gouttes:"goutte"};
 return aliases[key] ?? DOSE_UNITS.find(v=>v===key) ?? "";
}
export function lireDose(raw: string): number | null {
 const s=raw.trim();
 if (!/^\d+(?:[.,]\d+)?$/.test(s)) return null;
 const n=Number(s.replace(",","."));
 return Number.isFinite(n) && n>0 ? n : null;
}
export function doseValide(dose:string,unite:string):boolean {
 return dose.trim()==="" || (lireDose(dose)!==null && normaliserUniteDose(unite)!=="");
}

type ReferenceDoseFixe = {
 statut: string; dose: number | null; unite: string | null; doseBase: string | null;
 agePoidsConcerne?: string | null;
};
type MedicamentDoseFixe = {
 nom: string; dci?: string | null; temporaire?: boolean; preconisations?: ReferenceDoseFixe[];
};

/** A suggestion copied verbatim from a single validated fixed administration.
 * Never extrapolate a weight-based or conditional age/weight reference, and
 * never convert an active-substance dose to a volume. Saving remains explicit.
 */
export function doseFixeParAnimal(medicament: MedicamentDoseFixe): { dose: string; unite: string } | null {
 if (medicament.temporaire || (medicament.nom.trim().toUpperCase() === "TOLFINE" && !/tolf[ée]nam/i.test(medicament.dci ?? ""))) return null;
 const refs = medicament.preconisations ?? [];
 if (refs.length !== 1) return null;
 const ref = refs[0];
 if (ref.statut !== "VALIDE" || ref.doseBase !== "ANIMAL" || ref.agePoidsConcerne?.trim() || ref.dose == null) return null;
 const unite = normaliserUniteDose(ref.unite);
 const dose = String(ref.dose);
 // Only a practical administration quantity, not a mass of active ingredient or international units.
 if (!["ml","L","bolus","dose","comprimé","sachet","seringue","ampoule","goutte"].includes(unite) || lireDose(dose) === null) return null;
 return { dose, unite };
}
