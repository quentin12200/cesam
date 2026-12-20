"use client";
import DelaiAttenteInput from "@/app/components/DelaiAttenteInput";
import DoseUnitSelect from "@/app/components/DoseUnitSelect";
import { doseFixeSoin, fichePosologieIncoherente, voieProposeeSoin } from "@/lib/posologie-soin";
import PosologieSoin from "./PosologieSoin";


import { X } from "lucide-react";
import { VOIES_ADMINISTRATION } from "@/lib/medicament-categories";
import MedicamentPicker, { type MedicamentOption } from "./MedicamentPicker";
import ExecutantSelect, { type Intervenant } from "./ExecutantSelect";

export interface TraitementDraft {
  key: string;
  medicament: MedicamentOption | null;
  voie: string;
  executant: string;
  dose: string;
  uniteDosage: string;
  motif: string;
  doseUnique: boolean;
  delaiViande?: string;
  delaiLait?: string;
  frequence: string;
  dureeJours: string;
}

interface Props {
  draft: TraitementDraft;
  medicaments: MedicamentOption[];
  intervenants: Intervenant[];
  onChange: (draft: TraitementDraft) => void;
  onRemove: () => void;
  onIntervenantAdded: (i: Intervenant) => void;
  removable: boolean;
  medicamentVerrouille?: boolean;
  doseUniqueVerrouillee?: boolean;
  posologiePresDeLaDose?: boolean;
  simulation?: boolean;
  createSimulation?: (nom:string)=>MedicamentOption;
}

export default function TraitementDraftRow({ draft, medicaments, intervenants, onChange, onRemove, onIntervenantAdded, removable, medicamentVerrouille = false, doseUniqueVerrouillee = false, posologiePresDeLaDose = false, simulation = false, createSimulation }: Props) {
  function set<K extends keyof TraitementDraft>(field: K, value: TraitementDraft[K]) {
    onChange({ ...draft, [field]: value });
  }

  function choisirMedicament(m: MedicamentOption | null) {
    if (!m) {
      onChange({ ...draft, medicament: null, dose: "", uniteDosage: "", voie: "", delaiViande: "", delaiLait: "" });
      return;
    }
    const voie = voieProposeeSoin(m.preconisations, m.voie);
    const fixe = doseFixeSoin(m.preconisations, voie, m.temporaire || fichePosologieIncoherente(m));

    onChange({
      ...draft,
      medicament: m,
      voie,
      delaiViande: m.delaiAttenteViandeJ == null ? "" : String(m.delaiAttenteViandeJ),
      delaiLait: m.delaiAttenteLaitJ == null ? "" : String(m.delaiAttenteLaitJ),
      dose: fixe?.dose ?? "",
      uniteDosage: fixe?.unite ?? "",
    });
  }

  return (
    <div className="border border-gray-200 rounded-lg p-3 space-y-2.5 bg-gray-50/50">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <label className="text-xs text-gray-500 block mb-1">Médicament *</label>
          {medicamentVerrouille ? <p className="min-h-10 rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-slate-900">{draft.medicament?.nom ?? "Chargement…"}</p> :
            <MedicamentPicker allowQuickCreate={!simulation || !!createSimulation} createSimulation={simulation?createSimulation:undefined} medicaments={medicaments} value={draft.medicament} onChange={choisirMedicament} />}
        </div>
        {removable && (
          <button type="button" onClick={onRemove} className="mt-5 shrink-0 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded">
            <X size={15} />
          </button>
        )}
      </div>

      {!posologiePresDeLaDose && draft.medicament && <PosologieSoin medicament={draft.medicament} simulation={simulation} />}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-xs text-gray-500 block mb-1">Voie d&apos;administration *</label>
          <select aria-label="Voie d’administration" value={draft.voie} onChange={(e) => onChange({ ...draft, voie: e.target.value, dose: "", uniteDosage: "" })} className="w-full border rounded-lg px-3 py-2 text-sm bg-white">
            <option value="">Sélectionner…</option>
            {draft.voie && !VOIES_ADMINISTRATION.some((voie) => voie.code === draft.voie) && (
              <option value={draft.voie}>{draft.voie}</option>
            )}
            {VOIES_ADMINISTRATION.map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Exécutant(e) *</label>
          <ExecutantSelect simulation={simulation} intervenants={intervenants} value={draft.executant} onChange={(v) => set("executant", v)} onAdded={onIntervenantAdded} />
        </div>
      </div>

      {posologiePresDeLaDose && draft.medicament && <PosologieSoin medicament={draft.medicament} simulation={simulation} titre="Posologie en pharmacie" />}
      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="text-xs text-gray-500 block mb-1">Dose donnée {draft.medicament?.temporaire ? "*" : "(facultative)"}</label>
          <input type="text" inputMode="decimal" value={draft.dose} onChange={(e) => set("dose", e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm" aria-label="Dose administrée" placeholder="Si mesurée" />
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Unité</label>
          <DoseUnitSelect value={draft.uniteDosage} onChange={v=>set("uniteDosage",v)}/>
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Motif</label>
          <input value={draft.motif} onChange={(e) => set("motif", e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="ex: Mammite" />
        </div>
      </div>
      {draft.medicament?.temporaire && <div className="rounded border p-2 text-xs"><p className="font-semibold">Délais d’attente (à compléter plus tard)</p><div className="grid grid-cols-2 gap-2"><DelaiAttenteInput label="Délai viande" value={draft.delaiViande??""} onChange={v=>set("delaiViande",v)}/><DelaiAttenteInput label="Délai lait" value={draft.delaiLait??""} onChange={v=>set("delaiLait",v)}/></div><p className="text-amber-800">Vide = inconnu, jamais zéro.</p></div>}
      {!doseUniqueVerrouillee && <label className="flex min-h-11 items-center gap-2 rounded-lg border bg-white px-3 text-sm">
        <input type="checkbox" checked={draft.doseUnique} onChange={(e) => set("doseUnique", e.target.checked)} className="h-4 w-4 accent-green-700" />
        Dose unique
      </label>}
      {!draft.doseUnique && <div className="grid grid-cols-2 gap-2.5">
        <div><label className="text-xs text-gray-500 block mb-1">Fréquence</label><input value={draft.frequence} onChange={(e) => set("frequence", e.target.value)} placeholder="ex : matin et soir" className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
        <div><label className="text-xs text-gray-500 block mb-1">Durée (jours)</label><input type="number" min={2} value={draft.dureeJours} onChange={(e) => set("dureeJours", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
      </div>}
    </div>
  );
}
