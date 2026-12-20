"use client";

import type { PropositionDelaisActe } from "@/lib/ordonnance-delais-acte";
import DelaiAttenteInput from "@/app/components/DelaiAttenteInput";

import { useState } from "react";
import { formatFrequence, formatDureePreconisation } from "@/lib/preconisation-schedule";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Star, Pencil, ChevronDown, ChevronUp, Stethoscope, ArrowLeft, Package, Milk, Beef, Syringe } from "lucide-react";
import ConfirmDeleteButton from "@/app/components/ConfirmDeleteButton";
import {
  getCategorieMedicament,
  abregerVoie,
  formatVoie,
  formatDoseBase,
  formatPrecautions,
  formatStatutConsultation,
  isVisibleEnConsultation,
} from "@/lib/medicament-categories";
import MedicamentDetailClient from "./MedicamentDetailClient";
import PreconisationFields from "./PreconisationFields";
import RecordActionsMenu from "@/components/RecordActionsMenu";
import ConditionnementsSection from "./ConditionnementsSection";
import ConservationOuvertureSection from "./ConservationOuvertureSection";
import { useOriginNavigation } from "@/lib/use-origin-navigation";

interface MedicamentData {
  temporaire?: boolean;
  id: string;
  nom: string;
  dci: string | null;
  forme: string | null;
  categorie: string;
  voie: string | null;
  prescriptionRequise: boolean;
  actif: boolean;
  favori: boolean;
  actions: string | null;
  commentaire: string | null;
  delaiAttenteViandeJ: number | null;
  delaiAttenteLaitJ: number | null;
  stockActuel: number | null;
  stockUnite: string | null;
  stockSeuilAlert: number | null;
  conservationOuvertureStatut: string;
  conservationOuvertureJours: number | null;
  conservationOuvertureCondition: string | null;
  conservationOuvertureSource: string | null;
  conservationOuvertureNote: string | null;
}

interface PreconisationData {
  id: string;
  indicationMotif: string | null;
  categorieAnimaux: string | null;
  agePoidsConcerne: string | null;
  dose: number | null;
  unite: string | null;
  doseBase: string | null;
  voie: string | null;
  frequence: string | null;
  dureeValeur: number | null;
  dureeUnite: string | null;
  nombreAdministrations: number | null;
  precautions: string | null;
  delaiAttenteViandeJ: number | null;
  delaiAttenteLaitTraites: number | null;
  source: string | null;
  statut: string;
  commentaireVerification: string | null;
}

interface TermeData {
  id: string;
  terme: string;
  explication: string;
}

interface OrdonnanceAssociee {
  id: string;
  numero: string | null;
  date: string;
  veterinaireNom: string | null;
  statut: string;
}

interface HistoriqueItem {
  delaisOrdonnance?: PropositionDelaisActe | null;
  delaisInconnus?: {viande:boolean;lait:boolean};
  id: string;
  animalNutrav: string;
  animalNom: string | null;
  dateDebut: string;
  dose: number | null;
  uniteDosage: string | null;
  voie: string | null;
  motif: string | null;
  statut: string;
}

interface Props {
  medicament: MedicamentData;
  preconisations: PreconisationData[];
  termes: TermeData[];
  conditionnements: Array<{
    id: string;
    quantiteFlacon: number | null;
    uniteFlacon: string | null;
    doses: number;
    prixFlaconEur: number | null;
    conservationOuvertureStatut: string | null;
    conservationOuvertureJours: number | null;
    conservationOuvertureCondition: string | null;
    conservationOuvertureSource: string | null;
    conservationOuvertureNote: string | null;
  }>;
  ordonnances: OrdonnanceAssociee[];
  historique: HistoriqueItem[];
}

const STATUT_CLASSES: Record<string, string> = {
  "À vérifier": "bg-orange-100 text-orange-700",
  "Vérifié": "bg-green-100 text-green-700",
  "Archivé": "bg-gray-100 text-gray-400",
};

function PreconisationCard({ p, medicamentId }: { p: PreconisationData; medicamentId: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [erreur, setErreur] = useState("");
  const [form, setForm] = useState<Record<string, string>>({
    indicationMotif: p.indicationMotif ?? "", categorieAnimaux: p.categorieAnimaux ?? "", agePoidsConcerne: p.agePoidsConcerne ?? "", dose: p.dose != null ? String(p.dose) : "", unite: p.unite ?? "", doseBase: p.doseBase ?? "ANIMAL", voie: p.voie ?? "", frequence: p.frequence ?? "", dureeValeur: p.dureeValeur != null ? String(p.dureeValeur) : "", dureeUnite: p.dureeUnite ?? "JOUR", nombreAdministrations: p.nombreAdministrations != null ? String(p.nombreAdministrations) : "", precautions: p.precautions ?? "", delaiAttenteViandeJ: p.delaiAttenteViandeJ != null ? String(p.delaiAttenteViandeJ) : "", delaiAttenteLaitTraites: p.delaiAttenteLaitTraites != null ? String(p.delaiAttenteLaitTraites) : "",
  });
  const statutLabel = formatStatutConsultation(p.statut);
  const precautionsTexte = formatPrecautions(p.precautions);
  const animauxTexte = [p.categorieAnimaux, p.agePoidsConcerne].filter(Boolean).join(" · ");

  async function enregistrer() {
    setErreur("");
    try {
      const response = await fetch(`/api/preconisations/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!response.ok) { setErreur((await response.json()).error || "Enregistrement impossible."); return; }
      setEditing(false);
      router.refresh();
    } catch { setErreur("Enregistrement impossible. Vérifiez votre connexion."); }
  }
  async function dupliquer() { await fetch("/api/preconisations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, medicamentId, statut: "A_VERIFIER", source: "Duplication" }) }); router.refresh(); }
  async function archiver() { await fetch(`/api/preconisations/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ statut: "ARCHIVE" }) }); router.refresh(); }
  async function supprimer() { await fetch(`/api/preconisations/${p.id}`, { method: "DELETE" }); router.refresh(); }

  if (editing) return <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-3"><PreconisationFields form={form} onChange={(field, value) => setForm((current) => ({ ...current, [field]: value }))} />{erreur && <p role="alert" className="text-sm text-red-700">{erreur}</p>}<div className="flex gap-2"><button type="button" onClick={() => void enregistrer()} className="min-h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white">Enregistrer</button><button type="button" onClick={() => setEditing(false)} className="min-h-10 rounded-lg border bg-white px-4 text-sm">Annuler</button></div></div>;

  return (
    <div className="relative min-h-32 overflow-hidden rounded-xl border border-gray-200 bg-white py-3 pl-20 pr-3 text-sm shadow-sm space-y-2 sm:pl-24">
      <div className={`absolute bottom-3 left-3 top-3 flex w-14 flex-col items-center justify-center overflow-hidden rounded-xl font-bold sm:w-16 ${p.voie === "SC" ? "bg-green-50 text-green-700" : "bg-blue-50 text-blue-700"}`}><Syringe size={24} /><span className="mt-1 max-w-full text-center text-2xl leading-none tracking-tight">{abregerVoie(p.voie)}</span></div>
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words font-medium text-gray-800">{p.indicationMotif || "Sans indication précisée"}</span>
        <div className="flex items-center"><span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${STATUT_CLASSES[statutLabel]}`}>{statutLabel}</span><RecordActionsMenu onEdit={() => setEditing(true)} actions={[{ label: "Dupliquer", onSelect: dupliquer }, ...(p.statut !== "ARCHIVE" ? [{ label: "Archiver", onSelect: archiver }] : []), { label: "Supprimer", tone: "danger", confirmMessage: "Supprimer cette préconisation ?", onSelect: supprimer }]} /></div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 break-words text-xs text-gray-600 sm:grid-cols-3">
        {animauxTexte && <span>{animauxTexte}</span>}
        {p.dose != null && <span><b className="block text-gray-400 font-medium">Dose</b>{p.dose} {p.unite} {formatDoseBase(p.doseBase)}</span>}
        {p.voie && <span><b className="block text-gray-400 font-medium">Voie</b>{formatVoie(p.voie)}</span>}
        <span><b className="block text-gray-400 font-medium">Fréquence</b>{formatFrequence(p.frequence)}</span>
        {p.dureeValeur != null && <span><b className="block text-gray-400 font-medium">Durée</b>{formatDureePreconisation(p.dureeValeur, p.dureeUnite)}</span>}
        {p.nombreAdministrations != null && <span>{p.nombreAdministrations} prise{p.nombreAdministrations > 1 ? "s" : ""} au total</span>}
      </div>
      {(p.delaiAttenteViandeJ != null || p.delaiAttenteLaitTraites != null) && (
        <div className="grid grid-cols-2 gap-2 border-t pt-2 text-xs text-gray-600">
          {p.delaiAttenteViandeJ != null && <span className="flex items-center gap-1.5"><Beef size={14} className="text-red-500" /> Viande : {p.delaiAttenteViandeJ} j</span>}
          {p.delaiAttenteLaitTraites != null && <span className="flex items-center gap-1.5"><Milk size={14} className="text-blue-500" /> Lait : {p.delaiAttenteLaitTraites} traite(s)</span>}
        </div>
      )}
      {precautionsTexte && <div className="text-xs text-orange-700">{precautionsTexte}</div>}
    </div>
  );
}

function RegulariserActe({ h }: { h: HistoriqueItem }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [l, setL] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [confirmeSource, setConfirmeSource] = useState(false);
  const [manuel, setManuel] = useState(false);
  const [sauve, setSauve] = useState(false);
  const source = h.delaisOrdonnance;
  const valid = confirmed && (!h.delaisInconnus?.viande || /^(?:-1|\d+)$/.test(v))
    && (!h.delaisInconnus?.lait || /^(?:-1|\d+)$/.test(l));

  async function save(deOrdonnance: boolean) {
    if (busy || (deOrdonnance ? !confirmeSource || !source : !valid)) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/traitements/${h.id}${deOrdonnance ? "/delais-ordonnance" : ""}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deOrdonnance && source
          ? { confirme: true, ordonnanceId: source.ordonnanceId, viande: source.viande, lait: source.lait }
          : { confirmeDelais: true,
            ...(h.delaisInconnus?.viande ? { delaiAttenteViandeJ: Number(v) } : {}),
            ...(h.delaisInconnus?.lait ? { delaiAttenteLaitJ: Number(l) } : {}) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw Error(data?.error ?? "Enregistrement impossible.");
      }
      setSauve(true);
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Erreur"); }
    finally { setBusy(false); }
  }

  return <div className="space-y-2 rounded-lg border border-amber-300 bg-white p-3">
    <p className="font-semibold">{h.animalNutrav} · {new Date(h.dateDebut).toLocaleDateString("fr-FR")}</p>
    {sauve && <p role="status" className="text-sm text-green-900">Délais enregistrés.</p>}
    {source && !manuel && !sauve && <>
      <p className="text-sm">Ordonnance {source.rattacher ? "à confirmer" : "liée"} :{" "}
        <Link className="text-green-900 underline" href={`/ordonnances/${source.ordonnanceId}`}>{source.numero ?? "Sans numéro"} · {source.date.slice(0, 10).split("-").reverse().join("/")}</Link>
      </p>
      <p className="text-sm font-semibold">{[source.viande !== null ? `Viande : ${source.viande} j` : null, source.lait !== null ? `Lait : ${source.lait} j` : null].filter(Boolean).join(" · ")}</p>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={confirmeSource} onChange={e => setConfirmeSource(e.target.checked)} />C’est bien l’ordonnance de cet acte.</label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!confirmeSource || busy} onClick={() => void save(true)} className="min-h-11 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-50">{source.rattacher ? "Relier et reprendre les délais" : "Reprendre les délais"}</button>
        <button type="button" onClick={() => setManuel(true)} className="min-h-11 px-2 text-sm underline">Saisir autrement</button>
      </div>
    </>}
    {(!source || manuel) && !sauve && <>
      {!source && <p className="text-sm text-gray-700">Aucune ordonnance compatible identifiée avec certitude. Vérifie la source avant de renseigner cet acte.</p>}
      {h.delaisInconnus?.viande && <DelaiAttenteInput label="Viande" value={v} onChange={x => { setV(x); setConfirmed(false); }} />}
      {h.delaisInconnus?.lait && <DelaiAttenteInput label="Lait" value={l} onChange={x => { setL(x); setConfirmed(false); }} />}
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />Délais vérifiés pour cet acte</label>
      <button type="button" disabled={!valid || busy} onClick={() => void save(false)} className="min-h-11 rounded-lg bg-green-800 px-3 text-white disabled:opacity-50">Régulariser cet acte</button>
    </>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
  </div>;
}
export default function MedicamentFicheClient({ medicament, preconisations, termes, conditionnements, ordonnances, historique }: Props) {
  const { hrefWithOrigin } = useOriginNavigation();
  const router = useRouter();
  const [editMode, setEditMode] = useState(false);
  const [viande,setViande]=useState(medicament.delaiAttenteViandeJ?.toString()??"");
  const [lait,setLait]=useState(medicament.delaiAttenteLaitJ?.toString()??"");
  const [dci,setDci]=useState(medicament.dci??"");
  const [voie,setVoie]=useState(medicament.voie??"");
  const [confirmation,setConfirmation]=useState(false);
  const [erreurCompletion,setErreurCompletion]=useState("");
  const [completing,setCompleting]=useState(false);
  async function completer(){setCompleting(true);setErreurCompletion("");try{const res=await fetch(`/api/medicaments/${medicament.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({dci,voie,delaiAttenteViandeJ:Number(viande),delaiAttenteLaitJ:Number(lait),temporaire:false})});if(!res.ok){const j=await res.json();throw Error(j.error||"Enregistrement impossible");}router.refresh();}catch(e){setErreurCompletion(e instanceof Error?e.message:"Erreur");}finally{setCompleting(false);}}
  const [savingFavori, setSavingFavori] = useState(false);
  const [showSavoir, setShowSavoir] = useState(false);

  const cat = getCategorieMedicament(medicament.categorie);
  const actionsList = medicament.actions ? medicament.actions.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const preconisationsVisibles = preconisations.filter((p) => isVisibleEnConsultation(p.statut));

  async function toggleFavori() {
    setSavingFavori(true);
    await fetch(`/api/medicaments/${medicament.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favori: !medicament.favori }),
    });
    setSavingFavori(false);
    router.refresh();
  }

  if (editMode) {
    return (
      <div className="space-y-3">
        <button onClick={() => setEditMode(false)} className="flex items-center gap-1 text-sm text-blue-600 hover:underline">
          <ArrowLeft size={14} /> Retour à la fiche
        </button>
        <MedicamentDetailClient medicament={medicament} preconisations={preconisations} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {medicament.temporaire && <section className="rounded-xl border border-amber-300 p-3 space-y-2"><h2 className="font-bold">Fiche provisoire à compléter</h2><label className="block text-sm">Substance active<input value={dci} onChange={e=>{setDci(e.target.value);setConfirmation(false)}} className="w-full border rounded p-2"/></label><label className="block text-sm">Voie vérifiée<input value={voie} onChange={e=>{setVoie(e.target.value);setConfirmation(false)}} className="w-full border rounded p-2"/></label><div className="grid grid-cols-2 gap-2"><DelaiAttenteInput label="Viande" value={viande} onChange={x=>{setViande(x);setConfirmation(false)}}/><DelaiAttenteInput label="Lait" value={lait} onChange={x=>{setLait(x);setConfirmation(false)}}/></div><p className="text-xs">Vérifie les délais prescrits. Les actes déjà saisis sans délai ne sont pas automatiquement régularisés.</p><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmation} onChange={e=>setConfirmation(e.target.checked)}/>J’ai vérifié ces informations.</label><button type="button" disabled={completing||!confirmation||!dci.trim()||!voie.trim()||!(/^(?:-1|\d+)$/.test(viande))||!(/^(?:-1|\d+)$/.test(lait))} onClick={()=>void completer()} className="rounded bg-green-800 text-white px-3 py-2 disabled:opacity-50">Valider la fiche</button>{erreurCompletion&&<p role="alert">{erreurCompletion}</p>}</section>}
      {historique.some(h=>h.delaisInconnus?.viande||h.delaisInconnus?.lait)&&<section className="rounded-xl border border-amber-300 p-3 space-y-2"><h2 className="font-bold">Actes avec délais à compléter</h2>{historique.filter(h=>h.delaisInconnus?.viande||h.delaisInconnus?.lait).map(h=><RegulariserActe key={`${h.id}:${h.delaisInconnus?.viande}:${h.delaisInconnus?.lait}`} h={h}/>)}</section>}
      {/* Header */}
      <div className="space-y-2 rounded-xl bg-white p-3 shadow">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full px-3 py-1.5 text-sm font-semibold" style={{ background: cat.bg, color: cat.text }}>
            {cat.label}
          </span>
          {!medicament.actif && <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-500">Inactif</span>}
          <button onClick={toggleFavori} disabled={savingFavori} className="ml-auto p-1" aria-label="Favori"><Star size={17} className={medicament.favori ? "fill-yellow-400 text-yellow-400" : "text-gray-300"} /></button>
          <button onClick={() => setEditMode(true)} className="flex items-center gap-1 px-1.5 py-1 text-xs text-gray-500"><Pencil size={12} /> Modifier la fiche</button>
        </div>
        {(medicament.dci || medicament.forme || medicament.prescriptionRequise) && <p className="text-xs text-gray-500">{[medicament.dci, medicament.forme, medicament.prescriptionRequise ? "Ordonnance requise" : null].filter(Boolean).join(" · ")}</p>}
        <div className="flex items-center gap-1.5 border-t pt-2 text-xs text-gray-700"><Package size={14} className="text-gray-400" /><span><b>Stock :</b> {medicament.stockActuel ?? "—"} {medicament.stockUnite ?? ""}{medicament.stockSeuilAlert != null && <> · <b>Alerte :</b> {medicament.stockSeuilAlert} {medicament.stockUnite ?? ""}</>}</span></div>
      </div>

      <div className="flex justify-end">
        <Link href={hrefWithOrigin(`/sanitaire/nouvel-evenement?medicament=${medicament.id}`)}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-center text-sm font-semibold text-blue-700 hover:bg-blue-100">
          <Stethoscope size={14} /> Créer un événement sanitaire
        </Link>
      </div>

      {/* Préconisations prioritaires */}
      <section className="space-y-3">
        <h3 className="px-1 font-semibold text-gray-800">Préconisations</h3>
        {preconisationsVisibles.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-3">Aucune préconisation enregistrée</p>
        )}
        <div className="space-y-2">
          {preconisationsVisibles.map((p) => <PreconisationCard key={p.id} p={p} medicamentId={medicament.id} />)}
        </div>
      </section>

      {/* Actions / En savoir + */}
      {actionsList.length > 0 && (
        <div className="bg-white rounded-xl shadow p-4">
          <h3 className="font-semibold text-gray-800 text-sm mb-2">Actions</h3>
          <div className="flex flex-wrap gap-2">
            {actionsList.map((a) => (
              <span key={a} className="text-sm px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full">{a}</span>
            ))}
          </div>
          {termes.length > 0 && (
            <>
              <button onClick={() => setShowSavoir((v) => !v)}
                className="mt-2.5 text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1">
                {showSavoir ? <ChevronUp size={12} /> : <ChevronDown size={12} />} En savoir +
              </button>
              {showSavoir && (
                <div className="mt-2 space-y-1.5">
                  {termes.map((t) => (
                    <div key={t.id} className="text-xs text-gray-600">
                      <span className="font-medium text-gray-800">{t.terme}</span> : {t.explication}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <ConditionnementsSection medicamentId={medicament.id} initialConditionnements={conditionnements} />

      <ConservationOuvertureSection
        medicamentId={medicament.id}
        initialMedicament={medicament}
        initialConditionnements={conditionnements}
      />

      {/* Ordonnances associées */}
      <div className="bg-white rounded-xl shadow p-4 space-y-1">
        <h3 className="font-semibold text-gray-800 text-sm mb-1">Ordonnances associées</h3>
        {ordonnances.length === 0 && <p className="text-sm text-gray-400 text-center py-2">Aucune ordonnance associée</p>}
        {ordonnances.map((o) => (
          <div key={o.id} className="text-sm flex items-center justify-between border-b last:border-0 border-gray-50 py-1.5">
            <span>{o.numero ?? "N° inconnu"} — {o.veterinaireNom ?? "Prescripteur inconnu"}</span>
            <span className="text-xs text-gray-400">{new Date(o.date).toLocaleDateString("fr-FR")}</span>
          </div>
        ))}
      </div>

      {/* Historique d'utilisation */}
      <div className="bg-white rounded-xl shadow p-4 space-y-1">
        <h3 className="font-semibold text-gray-800 text-sm mb-1">Historique d&apos;utilisation</h3>
        {historique.length === 0 && <p className="text-sm text-gray-400 text-center py-2">Aucun traitement enregistré</p>}
        {historique.slice(0, 15).map((h) => (
          <div key={h.id} className="text-sm flex items-center justify-between gap-2 border-b last:border-0 border-gray-50 py-1.5">
            <span className="min-w-0 truncate">
              <Link href={`/troupeau/${h.animalNutrav}`} className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded font-bold hover:bg-blue-100">
                {h.animalNutrav}
              </Link>
              {h.animalNom && <span className="ml-1.5">{h.animalNom}</span>}
              {h.motif && <span className="text-gray-400 ml-1.5">— {h.motif}</span>}
            </span>
            <span className="text-xs text-gray-400 shrink-0">{new Date(h.dateDebut).toLocaleDateString("fr-FR")}</span>
            <ConfirmDeleteButton url={`/api/traitements/${h.id}`} confirmMessage="Confirmer la suppression de ce traitement ?" />
          </div>
        ))}
      </div>
    </div>
  );
}