"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMomentActuel } from "@/lib/evenements-sanitaires";
import { normaliserNutrav } from "@/lib/identification";
import { useRouter } from "next/navigation";
import { precisionsPassees, type NoteVelage } from "@/lib/notes-velage";
import { useOriginNavigation } from "@/lib/use-origin-navigation";

type Qualificatif = "NORMAL" | "DIFFICILE" | "AVORTEMENT" | "MORT_NEE";
type Veau = { detailId?: string | null; animalId?: string | null; nutrav: string; nunati: string; sexe: "M" | "F" | ""; nom: string; statut: "VIVANT" | "MORT_NE" };
type TaureauOption = { id: string; nupere: string; nopere: string | null; traper: string | null };
type Capteur = { numero: number; actif: boolean; animalNutrav: string | null };
type ProchaineAVeler = { nutrav: string; nobovi: string | null; dateVelagePrevue: string };
const vide = (statut: Veau["statut"] = "VIVANT"): Veau => ({ nutrav: "", nunati: "", sexe: "", nom: "", statut });
const COMPLICATIONS = ["Non-délivrance", "Rétention placentaire", "Retournement de matrice", "Prolapsus vaginal"];
const QUALIFICATIFS: { value: Qualificatif; label: string; color: string }[] = [
  { value: "NORMAL", label: "Normal", color: "bg-green-500 border-green-500" },
  { value: "DIFFICILE", label: "Difficile", color: "bg-orange-400 border-orange-400" },
  { value: "AVORTEMENT", label: "Avortement", color: "bg-red-500 border-red-500" },
  { value: "MORT_NEE", label: "Mort-né", color: "bg-gray-600 border-gray-600" },
];
const PRECISIONS: Record<Qualificatif, { value: string; label: string }[]> = {
  NORMAL: [{ value: "SEULE", label: "Seule" }, { value: "ASSISTEE", label: "Assistée" }],
  DIFFICILE: [{ value: "MAUVAIS_POSITIONNEMENT", label: "Mauvais positionnement" }, { value: "GROS_VEAU", label: "Gros veau" }, { value: "VACHE_NON_PREPAREE", label: "Vache non préparée" }, { value: "CESARIENNE", label: "Césarienne" }],
  AVORTEMENT: [], MORT_NEE: [],
};
export interface EditableVelage {
  id: string;
  vacheNutrav: string;
  vacheNom: string | null;
  date: string;
  moment: string | null;
  qualificatif: Qualificatif;
  sousType: string | null;
  capteur: number | null;
  pereNom: string | null;
  pereTaureauId?: string | null;
  notes: string | null;
  veaux: Veau[];
}

interface Props { initialOpen?: boolean; initialMere?: string; initialDate?: string; initialSexe?: "M" | "F" | ""; initialVelage?: EditableVelage | null; prochainesAVeler?: ProchaineAVeler[]; capteurs?: Capteur[]; numeroVeauPropose: string; numeroNationalPropose: string; identificationsProposees: Array<{ nutrav: string; nunati: string }>; numerosUtilises: string[]; numerosNationauxUtilises: string[]; lotBoucles: { quantite: number; restantes: number } | null }

export default function VelageFormWrapper({ initialOpen = false, initialMere = "", initialDate, initialSexe = "", initialVelage = null, prochainesAVeler = [], capteurs = [], numeroVeauPropose, numeroNationalPropose, identificationsProposees, numerosUtilises, numerosNationauxUtilises, lotBoucles }: Props) {
  const router = useRouter();
  const { closeToOrigin, completeToOrigin } = useOriginNavigation();
  const today = new Date().toISOString().split("T")[0];
  const editing = initialVelage !== null;
  const [open, setOpen] = useState(initialOpen || editing), [mere, setMere] = useState(initialVelage?.vacheNutrav ?? initialMere);
  const [mereNom, setMereNom] = useState<string | null>(initialVelage?.vacheNom ?? null), [date, setDate] = useState(initialVelage?.date.slice(0, 10) ?? initialDate ?? today);
  const [veaux, setVeaux] = useState<Veau[]>(initialVelage?.veaux ?? [{ ...vide(), sexe: initialSexe, nutrav: numeroVeauPropose, nunati: numeroNationalPropose }]);
  const [qualificatif, setQualificatif] = useState<Qualificatif>(initialVelage?.qualificatif ?? "NORMAL"), [precision, setPrecision] = useState(initialVelage?.sousType ?? "SEULE");
  const [capteur, setCapteur] = useState(initialVelage?.capteur ? String(initialVelage.capteur) : ""), [pereNom, setPereNom] = useState(initialVelage?.pereNom ?? ""), [pereAuto, setPereAuto] = useState(false);
  const [pereTaureauId, setPereTaureauId] = useState(initialVelage?.pereTaureauId ?? "");
  const [taureaux, setTaureaux] = useState<TaureauOption[]>([]);
  const [nouveauPere, setNouveauPere] = useState(false);
  const [nouveauNumero, setNouveauNumero] = useState("");
  const [pereErreur, setPereErreur] = useState("");
  const [creationPereEnCours, setCreationPereEnCours] = useState(false);
  const pereSaisi = useRef(false);
  const rechercheMere = useRef(0);

  function reinitialiserPere() {
    pereSaisi.current = false;
    setPereNom("");
    setPereTaureauId("");
    setPereAuto(false);
    setNouveauPere(false);
    setNouveauNumero("");
    setPereErreur("");
  }

  function choisirPere(taureau: TaureauOption) {
    pereSaisi.current = true;
    setPereTaureauId(taureau.id);
    setPereNom(taureau.nopere || taureau.nupere);
    setPereAuto(false);
    setNouveauPere(false);
    setNouveauNumero("");
    setPereErreur("");
  }
  useEffect(() => { void fetch("/api/taureaux").then(r => r.json()).then(d => setTaureaux(d.taureaux ?? [])).catch(() => setPereErreur("Liste des pères indisponible")); }, []);
  const candidatsPere = useMemo(() => taureaux.filter(t => `${t.nopere ?? ""} ${t.nupere} ${t.traper ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(pereNom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())).slice(0, 12), [taureaux, pereNom]);
  async function creerPere() {
    if (creationPereEnCours) return;
    setCreationPereEnCours(true);
    setPereErreur("");
    const recherche = rechercheMere.current;
    try {
      const res = await fetch("/api/taureaux", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nopere: pereNom.trim(), nupere: nouveauNumero.trim() || undefined, numeroACompleter: !nouveauNumero.trim() }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Création impossible");
      setTaureaux(prev => [...prev, data]);
      if (rechercheMere.current === recherche) choisirPere(data);
    } catch (error) {
      if (rechercheMere.current === recherche) {
        setPereErreur(error instanceof Error ? error.message : "Création impossible");
      }
    } finally {
      setCreationPereEnCours(false);
    }
  }
  const [moment, setMoment] = useState(initialVelage?.moment ?? ""), [notes, setNotes] = useState(initialVelage?.notes ?? "");
  const [historiqueMere, setHistoriqueMere] = useState<{ nutrav: string; velages: NoteVelage[] } | null>(null);
  const antecedents = !editing && historiqueMere?.nutrav === mere
    ? precisionsPassees(historiqueMere.velages, date) : [];
  const [complications, setComplications] = useState<Set<string>>(new Set()), [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const numerosInitiaux = new Set(initialVelage?.veaux.map((veau) => veau.nutrav).filter(Boolean) ?? []);
  const nationauxInitiaux = new Set(initialVelage?.veaux.map((veau) => veau.nunati).filter(Boolean) ?? []);
  const numerosPris = new Set(numerosUtilises.filter((numero) => !numerosInitiaux.has(numero)));
  const suggestionsMere = useMemo(() => {
    const filtre = mere.trim().toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return prochainesAVeler
      .filter((suggestion) => !filtre || `${suggestion.nutrav} ${suggestion.nobovi ?? ""}`
        .toLocaleLowerCase("fr-FR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .includes(filtre))
      .slice(0, 10);
  }, [mere, prochainesAVeler]);

  const chargerMere = useCallback(async (nutrav: string) => {
    const recherche = ++rechercheMere.current;
    if (nutrav.length < 3) return;
    try {
      const res = await fetch(`/api/animaux/${nutrav}`);
      if (!res.ok) return;
      const data = await res.json();
      if (rechercheMere.current !== recherche) return;
      setMereNom(data.nobovi);
      setHistoriqueMere({ nutrav, velages: data.velagesVache ?? [] });
      const nom = data.saillies?.[0]?.taureau?.nopere ?? data.saillies?.[0]?.pereNom ?? "";
      if (nom && !pereSaisi.current) { setPereNom(nom); setPereAuto(true); }
      const attribue = capteurs.find((c) => c.actif && c.animalNutrav === nutrav);
      if (attribue) setCapteur(String(attribue.numero));
    } catch {}
  }, [capteurs]);
  useEffect(() => { if (!editing && initialOpen && initialMere) void chargerMere(initialMere); }, [chargerMere, editing, initialMere, initialOpen]);

  function changerMere(value: string) {
    const n = value.toUpperCase();
    rechercheMere.current++;
    reinitialiserPere();
    setMere(n);
    setHistoriqueMere(null);
    setMereNom(null);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => void chargerMere(n), 500);
  }
  function selectionnerMere(suggestion: ProchaineAVeler) {
    if (debounce.current) clearTimeout(debounce.current);
    if (suggestion.nutrav !== mere) { reinitialiserPere(); setHistoriqueMere(null); }
    setMere(suggestion.nutrav);
    setMereNom(suggestion.nobovi);
    setSuggestionsOpen(false);
    void chargerMere(suggestion.nutrav);
  }
  function prochaineIdentification(existants: Veau[]) { return identificationsProposees.find((numero) => !numerosUtilises.includes(numero.nutrav) && !numerosNationauxUtilises.includes(numero.nunati) && !existants.some((veau) => veau.nutrav === numero.nutrav || veau.nunati === numero.nunati)) ?? { nutrav: "", nunati: "" }; }
  function ajouterVeau() {
    setVeaux((v) => qualificatif === "MORT_NEE"
      ? [...v, vide("MORT_NE")]
      : [...v, { ...vide(), ...prochaineIdentification(v) }]);
  }
  function supprimerVeau(index: number) {
    if (veaux[index]?.detailId || veaux[index]?.animalId) {
      setMessage({ text: "Un veau déjà enregistré ne peut pas être retiré ici.", ok: false });
      return;
    }
    setVeaux((v) => v.filter((_, i) => i !== index));
  }
  function modifierVeau(index: number, data: Partial<Veau>) { setVeaux((v) => v.map((veau, i) => i === index ? { ...veau, ...data } : veau)); }
  function changerQualificatif(q: Qualificatif) {
    if (editing && q === "AVORTEMENT" && veaux.some((veau) => veau.detailId || veau.animalId)) {
      setMessage({ text: "Le passage en avortement supprimerait des veaux existants. Cette modification est bloquée.", ok: false });
      return;
    }
    setQualificatif(q); setPrecision(q === "NORMAL" ? "SEULE" : ""); if (q !== "DIFFICILE") setComplications(new Set());
    if (q === "AVORTEMENT") setVeaux([]); else if (q === "MORT_NEE") setVeaux((v) => (v.length ? v : [vide("MORT_NE")]).map((veau) => ({
      ...veau,
      ...(!veau.detailId && !veau.animalId ? { nutrav: "", nunati: "" } : {}),
      statut: "MORT_NE",
    })));
    else setVeaux((v) => {
      const presents = v.length ? v : [{ ...vide(), nutrav: numeroVeauPropose, nunati: numeroNationalPropose }];
      return qualificatif === "MORT_NEE" ? presents.map((veau) => ({ ...veau, statut: "VIVANT" as const })) : presents;
    });
  }
  function reset() { rechercheMere.current++; if (debounce.current) clearTimeout(debounce.current); reinitialiserPere(); setMere(""); setMereNom(null); setDate(today); setVeaux([{ ...vide(), nutrav: numeroVeauPropose, nunati: numeroNationalPropose }]); setQualificatif("NORMAL"); setPrecision("SEULE"); setCapteur(""); setMoment(""); setNotes(""); setHistoriqueMere(null); setComplications(new Set()); }
  function fermer() {
    if (editing) {
      closeToOrigin("/velage");
      return;
    }
    setOpen(false); reset(); closeToOrigin();
  }

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      const numeros = veaux.map((veau) => veau.nutrav).filter(Boolean);
      const indisponible = numeros.find((numero, index) => numerosPris.has(numero) || numeros.indexOf(numero) !== index);
      if (indisponible) throw new Error(`Le numéro ${indisponible} est déjà utilisé`);
      const nationaux = veaux.map((veau) => veau.nunati).filter(Boolean);
      const nationalIndisponible = nationaux.find((numero, index) => (numerosNationauxUtilises.includes(numero) && !nationauxInitiaux.has(numero)) || nationaux.indexOf(numero) !== index);
      if (nationalIndisponible) throw new Error(`Le numéro national ${nationalIndisponible} est déjà utilisé`);
      if (veaux.some((veau) => veau.nutrav && !/^\d{4}$/.test(veau.nutrav))) throw new Error("Le numéro de travail doit contenir 4 chiffres");
      if (veaux.some((veau) => veau.nunati && veau.nutrav !== veau.nunati.slice(-4))) throw new Error("Le numéro de travail doit correspondre aux 4 derniers chiffres du numéro national");
      const endpoint = editing ? `/api/velages/${initialVelage.id}` : "/api/velages";
      const res = await fetch(endpoint, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vacheNutrav: mere, date, moment: moment || undefined, qualificatif, sousType: precision || undefined, capteur: capteur ? Number(capteur) : undefined, pereNom: pereNom || undefined, pereTaureauId: pereTaureauId || undefined, notes: notes.trim() || null, veaux }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error ?? "Erreur");
      if (!editing && qualificatif === "DIFFICILE") { const types = new Set(complications); if (precision === "CESARIENNE") types.add("Césarienne"); await Promise.all(Array.from(types).map((type) => fetch("/api/evenements/batch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ animalIds: [data.vacheId], date, moment: getMomentActuel(), categorie: "INTERVENTION", type, description: `Suite au vêlage du ${new Date(date).toLocaleDateString("fr-FR")}` }) }).catch(() => {}))); }
      setOpen(false); reset();
      const success = editing ? "Vêlage modifié" : "Vêlage enregistré !";
      if (completeToOrigin(success, editing ? "/velage" : undefined)) return;
      setMessage({ text: success, ok: true });
      router.refresh();
    } catch (err) { setMessage({ text: String(err).replace("Error: ", ""), ok: false }); } finally { setSaving(false); }
  }

  const changementsSensibles: string[] = [];
  if (initialVelage) {
    if (date !== initialVelage.date.slice(0, 10)) changementsSensibles.push(`la date : ${initialVelage.date.slice(0, 10)} → ${date}`);
    if (veaux.length > initialVelage.veaux.length) changementsSensibles.push(`l’ajout de ${veaux.length - initialVelage.veaux.length} veau(x)`);
    if (veaux.length < initialVelage.veaux.length) changementsSensibles.push(`le retrait de ${initialVelage.veaux.length - veaux.length} veau(x)`);
    for (const initial of initialVelage.veaux) {
      const current = veaux.find((veau) => veau.detailId === initial.detailId && veau.animalId === initial.animalId);
      if (!current) continue;
      if (current.statut !== initial.statut) changementsSensibles.push(`le statut du veau ${initial.nutrav || initial.nom || "sans numéro"}`);
      if (current.nutrav !== initial.nutrav || current.nunati !== initial.nunati) changementsSensibles.push(`le numéro du veau ${initial.nutrav || initial.nom || "sans numéro"}`);
    }
  }

  return <>
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="text-xl font-bold text-gray-800">Vêlages</h2>
      {!editing && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-pink-700 px-3 py-2 text-sm font-semibold text-white hover:bg-pink-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-700"
        >
          <Plus aria-hidden="true" size={16} />
          Enregistrer un vêlage
        </button>
      )}
    </header>
    {message && <div className={`px-4 py-3 rounded-xl text-sm border ${message.ok ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"}`}>{message.text}</div>}
    {open && <div className="fixed inset-0 bg-black/50 z-50 flex items-end"><div className="bg-white rounded-t-2xl w-full p-4 max-h-[92vh] overflow-y-auto"><div className="flex justify-between mb-3"><h3 className="text-lg font-bold">{editing ? "Modifier le vêlage" : "Enregistrer un vêlage"}</h3><button type="button" onClick={fermer} aria-label="Fermer le formulaire de vêlage" className="min-h-11 min-w-11 rounded-lg text-2xl text-gray-600 px-2">×</button></div>
      <form onSubmit={enregistrer} className="space-y-3">
        {lotBoucles && lotBoucles.restantes <= Math.ceil(lotBoucles.quantite * 0.25) && <div className={`rounded-lg border px-3 py-2 text-sm ${lotBoucles.restantes === 0 ? "border-red-300 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>{lotBoucles.restantes === 0 ? "Lot de boucles épuisé. Ajoutez un nouveau lot dans les Paramètres." : "Le lot de boucles arrive bientôt à sa fin. Pensez à commander un nouveau lot."}</div>}
        <div className="grid grid-cols-2 gap-3"><div className="relative"><label className="block text-sm font-medium mb-1">NUTRAV de la vache</label><input value={mere} onFocus={() => { if (!editing) setSuggestionsOpen(true); }} onKeyDown={(e) => { if (e.key === "Escape") setSuggestionsOpen(false); }} onChange={(e) => { changerMere(e.target.value); setSuggestionsOpen(true); }} readOnly={editing} required role="combobox" aria-autocomplete="list" aria-expanded={!editing && suggestionsOpen} aria-controls="prochaines-a-veler" autoComplete="off" className={`w-full border rounded-lg px-3 py-2.5 font-mono ${editing ? "bg-gray-100 text-gray-700" : ""}`} />{mereNom && <p className="text-xs text-emerald-600 mt-1">{mereNom}</p>}{!editing && suggestionsOpen && <div id="prochaines-a-veler" className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg"><div className="flex items-center justify-between border-b border-gray-100 px-3 py-2"><p className="text-xs font-semibold text-gray-700">Prochaines à vêler</p><button type="button" onClick={() => setSuggestionsOpen(false)} className="min-h-8 px-2 text-xs font-medium text-gray-500">Fermer</button></div><div className="max-h-64 overflow-y-auto">{suggestionsMere.length > 0 ? suggestionsMere.map((suggestion) => <button key={suggestion.nutrav} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => selectionnerMere(suggestion)} className="flex min-h-12 w-full items-center justify-between gap-2 border-b border-gray-50 px-3 py-2 text-left last:border-0"><span className="min-w-0"><span className="block font-mono text-sm font-semibold text-gray-900">{suggestion.nutrav}</span>{suggestion.nobovi && <span className="block truncate text-xs text-gray-600">{suggestion.nobovi}</span>}</span><span className="shrink-0 text-xs text-gray-500">{new Date(suggestion.dateVelagePrevue).toLocaleDateString("fr-FR")}</span></button>) : <p className="px-3 py-3 text-xs text-gray-500">Aucune vache trouvée</p>}</div></div>}</div><div><label className="block text-sm font-medium mb-1">Date du vêlage</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="w-full border rounded-lg px-3 py-2.5" /></div></div>
        {editing && <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-600">La mère ne peut pas encore être modifiée sur un vêlage déjà enregistré, afin d’éviter des incohérences dans la reproduction, le tarissement et les événements associés.</p>}
        <div><label className="block text-sm font-medium mb-1.5">Déroulement</label><div className="grid grid-cols-2 gap-2">{QUALIFICATIFS.map((q) => <button key={q.value} type="button" onClick={() => changerQualificatif(q.value)} className={`min-h-11 py-2.5 rounded-lg text-sm font-semibold border ${qualificatif === q.value ? `${q.color} text-white` : "border-gray-200 bg-white"}`}>{q.label}</button>)}</div></div>
        {!!PRECISIONS[qualificatif].length && <div><label className="block text-xs text-gray-500 mb-1.5">Précision</label><div className="grid grid-cols-2 gap-2">{PRECISIONS[qualificatif].map((p) => <button key={p.value} type="button" onClick={() => setPrecision(p.value)} className={`min-h-11 py-2 rounded-lg text-sm border ${precision === p.value ? "border-gray-500 bg-gray-100 font-semibold" : "border-gray-200"}`}>{p.label}</button>)}</div></div>}
        {qualificatif === "DIFFICILE" && <label className="block text-sm font-medium">
          Précisions sur le vêlage <span className="font-normal text-gray-500">(facultatif)</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
            placeholder="Ex. : veau présenté par l’arrière"
            className="mt-1 w-full rounded-lg border px-3 py-2.5 text-base font-normal" />
        </label>}
        {antecedents.length > 0 && <details key={mere} className="rounded-lg border border-amber-200 bg-amber-50 px-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-amber-900">
            Précisions des vêlages précédents ({antecedents.length})
          </summary>
          <ul className="space-y-2 pb-3 text-sm text-gray-800">
            {antecedents.map((velage) => <li key={velage.id}>
              <span className="font-medium">{new Date(velage.date).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</span>
              <p className="whitespace-pre-wrap break-words">{velage.notes}</p>
            </li>)}
          </ul>
        </details>}
        {qualificatif !== "AVORTEMENT" && <div className="space-y-2.5">
          {veaux.map((veau, i) => {
            const doublon = veau.nutrav !== "" && veaux.some((autre, j) => j !== i && autre.nutrav === veau.nutrav);
            const disponible = veau.nutrav !== "" && !numerosPris.has(veau.nutrav) && !doublon;
            return <div key={veau.detailId ?? veau.animalId ?? i} className="border border-gray-200 rounded-xl p-3 space-y-2.5"><div className="flex items-center justify-between"><p className="font-semibold text-gray-800">Veau {i + 1}</p>{(i > 0 || (editing && veaux.length > 1)) && !veau.detailId && !veau.animalId && <button type="button" onClick={() => supprimerVeau(i)} className="min-h-11 text-sm text-gray-600 px-2 py-1.5">Retirer</button>}{veau.animalId && <span className="text-[11px] text-gray-500">Fiche existante conservée</span>}</div>
              <div className="space-y-2"><div><input value={veau.nutrav} onBlur={() => modifierVeau(i, { nutrav: normaliserNutrav(veau.nutrav, 4, true) })} onChange={(e) => modifierVeau(i, { nutrav: e.target.value.replace(/\D/g, "").slice(-4) })} placeholder="Numéro de travail" inputMode="numeric" className={`w-full border rounded-lg px-3 py-2.5 font-mono bg-white ${veau.nutrav && !disponible ? "border-red-400" : ""}`} />{veau.nutrav && <p className={`text-xs mt-1 ${disponible ? "text-emerald-600" : "text-red-600"}`}>{disponible ? "Numéro disponible" : "Numéro déjà utilisé"}</p>}</div><div><input value={veau.nunati} onChange={(e) => modifierVeau(i, { nunati: e.target.value.toUpperCase() })} placeholder={veau.statut === "MORT_NE" ? "Numéro national (facultatif)" : "Numéro national"} className={`w-full border rounded-lg px-3 py-2 text-sm font-mono bg-gray-50 ${veau.nunati && numerosNationauxUtilises.includes(veau.nunati) && !nationauxInitiaux.has(veau.nunati) ? "border-red-400" : ""}`} />{!veau.nunati && <p className="mt-1 text-xs text-gray-500">{veau.statut === "MORT_NE" ? "Facultatif pour un mort-né" : "Numéro national à compléter"}</p>}</div><p className="text-[11px] leading-4 text-gray-500">{veau.statut === "MORT_NE" ? "Conservé dans l’historique, sans consommation de boucle." : "Vérifiez que ces numéros correspondent bien à la boucle utilisée."}</p></div>
              <div className="grid grid-cols-2 gap-2">{(["M", "F"] as const).map((s) => <button key={s} type="button" onClick={() => modifierVeau(i, { sexe: s })} className={`min-h-11 py-2 rounded-lg border text-sm ${veau.sexe === s ? (s === "M" ? "bg-sky-500 text-white border-sky-500" : "bg-pink-500 text-white border-pink-500") : "bg-white border-gray-200"}`}>{s === "M" ? "♂ Mâle" : "♀ Femelle"}</button>)}</div>
              <input value={veau.nom} onChange={(e) => modifierVeau(i, { nom: e.target.value })} placeholder="Nom / surnom (optionnel)" className="w-full border rounded-lg px-3 py-2.5 bg-white" />
              {qualificatif === "MORT_NEE" ? <p className="text-xs text-gray-500">Statut mort-né appliqué automatiquement, sans consommation de boucle.</p> : <button type="button" onClick={() => modifierVeau(i, {
                statut: veau.statut === "VIVANT" ? "MORT_NE" : "VIVANT",
                ...(veau.statut === "VIVANT" && !veau.detailId && !veau.animalId ? { nutrav: "", nunati: "" } : {}),
              })} className="text-xs text-gray-500 underline underline-offset-2 py-1">{veau.statut === "VIVANT" ? "Signaler ce veau comme mort-né" : "Statut : mort-né — remettre vivant"}</button>}
            </div>;
          })}
          <button type="button" onClick={ajouterVeau} className="min-h-11 text-sm text-purple-700 border border-purple-200 bg-purple-50 rounded-full px-3 py-2">+ Naissance multiple</button>
        </div>}
        {qualificatif === "DIFFICILE" && !editing && <div className="bg-red-50 rounded-xl p-3"><label className="block text-sm font-semibold text-red-800 mb-2">Complications sanitaires (optionnel)</label><div className="grid grid-cols-2 gap-2">{COMPLICATIONS.map((c) => <button key={c} type="button" onClick={() => setComplications((p) => { const n = new Set(p); n.has(c) ? n.delete(c) : n.add(c); return n; })} className={`min-h-11 py-2 rounded-lg text-sm border ${complications.has(c) ? "border-red-500 bg-red-100" : "border-gray-200 bg-white"}`}>{c}</button>)}</div></div>}
        {editing && qualificatif === "DIFFICILE" && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Les anciens événements sanitaires liés aux complications ne sont ni déplacés, ni supprimés, ni recréés pendant cette modification. Cela évite tout doublon.</p>}
        <div className="grid grid-cols-2 gap-3"><div><label className="block text-sm font-medium mb-1">Père (nom ou numéro)</label><input value={pereNom} onChange={(e) => { pereSaisi.current = true; setPereNom(e.target.value); setPereTaureauId(""); setPereAuto(false); }} className="w-full border rounded-lg px-3 py-2.5" placeholder="Ex. PEP" />{pereTaureauId ? <p className="text-xs text-emerald-700">Père relié à sa fiche</p> : pereNom && <p className="text-xs text-amber-700">Sélectionnez une fiche pour enregistrer la filiation.</p>}{pereNom && !pereTaureauId && <div className="max-h-40 overflow-auto border rounded-lg">{candidatsPere.map(t => <button key={t.id} type="button" className="block min-h-11 w-full text-left px-3 py-3 text-sm border-b active:bg-green-50" onClick={() => choisirPere(t)}>{t.nopere || "Sans nom"} · {t.nupere}</button>)}</div>}{!pereTaureauId && <button type="button" className="min-h-11 text-xs underline mt-1" onClick={() => setNouveauPere(v => !v)}>+ Nouveau taureau</button>}{nouveauPere && <div className="space-y-1"><input aria-label="Numéro national du nouveau père" placeholder="Numéro national (facultatif)" value={nouveauNumero} onChange={e => setNouveauNumero(e.target.value)} className="w-full border rounded p-2 text-sm" /><button type="button" disabled={creationPereEnCours} onClick={() => void creerPere()} className="min-h-11 text-sm bg-green-700 text-white rounded px-3 py-2">Créer, compléter plus tard si besoin</button></div>}{pereErreur && <p className="text-xs text-red-600">{pereErreur}</p>}{pereAuto && <p className="text-xs text-emerald-500">Prérempli — vérifier la fiche</p>}</div><div><label className="block text-sm font-medium mb-1">Capteur (optionnel)</label><select value={capteur} onChange={(e) => setCapteur(e.target.value)} className="w-full border rounded-lg px-3 py-2.5"><option value="">Aucun</option>{capteurs.map((c) => <option key={c.numero} value={c.numero}>Capteur {c.numero}{c.actif && c.animalNutrav ? ` — ${c.animalNutrav}` : ""}</option>)}</select></div></div>
        <div className="grid grid-cols-2 gap-3"><div><label className="block text-sm font-medium mb-1">Moment (optionnel)</label><select value={moment} onChange={(e) => setMoment(e.target.value)} className="w-full border rounded-lg px-3 py-2.5"><option value="">Non renseigné</option><option value="Matin">Matin</option><option value="Soir">Soir</option></select></div>{qualificatif !== "DIFFICILE" && <label className="block text-sm font-medium">Remarques<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border px-3 py-2.5 font-normal" /></label>}</div>
        {editing && changementsSensibles.length > 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2"><p className="text-sm font-semibold text-amber-950">Vous allez modifier :</p><ul className="mt-1 list-disc pl-5 text-xs leading-5 text-amber-900">{[...new Set(changementsSensibles)].map((changement) => <li key={changement}>{changement}</li>)}</ul></div>}
        <button disabled={saving} className="w-full bg-pink-500 text-white py-3 rounded-xl font-semibold disabled:opacity-50">{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Enregistrer le vêlage"}</button>
      </form></div></div>}
  </>;
}
