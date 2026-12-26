"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Tag } from "lucide-react";
import { createPortal } from "react-dom";
import SelectionModal from "@/components/SelectionModal";
import {
  getCategorieLabel,
  getCategoriesDisponibles,
  CATEGORIES_LABELS,
  type CategorieAnimal,
} from "@/lib/utils";

interface Props {
  nutrav: string;
  sexbov: string;
  danais: string;
  estGenisse: boolean;
  categorie: string | null;
  bandeau?: boolean;
}

export default function CategorieButton({ nutrav, sexbov, danais, estGenisse, categorie, bandeau = false }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [erreur, setErreur] = useState("");
  const [choixEngraissement, setChoixEngraissement] = useState<"A_ENGRAISSER" | "ENGRAISSEMENT" | null>(null);
  const [motif, setMotif] = useState("");

  const cats = getCategoriesDisponibles(sexbov);
  const currentLabel = getCategorieLabel(sexbov, new Date(danais), estGenisse, categorie);
  const currentCat = (categorie as CategorieAnimal | null) ?? null;

  async function changeCategorie(newCat: CategorieAnimal | null, motifEngraissement?: string) {
    setSaving(true);
    setErreur("");
    try {
      const response = await fetch(`/api/animaux/${encodeURIComponent(nutrav)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categorie: newCat, ...(motifEngraissement !== undefined ? { motifEngraissement } : {}) }),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.error ?? "Changement impossible.");
      }
      setOpen(false);
      setChoixEngraissement(null);
      setMotif("");
      router.refresh();
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Changement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button" onClick={() => { setErreur(""); setChoixEngraissement(null); setMotif(""); setOpen(true); }}
        aria-label={bandeau ? `Changer la catégorie · ${currentLabel}` : "Changer la catégorie"}
        className={bandeau ? "inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/60 bg-white/10 px-2 text-xs font-semibold text-white hover:bg-white/20 sm:text-sm" : "flex items-center gap-1.5 text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-600 hover:border-green-400 hover:text-green-700 transition-colors shadow-sm"}
      >
        {bandeau ? <>{currentLabel} <ChevronDown size={14} aria-hidden="true"/></> : <><Tag size={12} /> Changer catégorie</>}
      </button>

      {open && createPortal((
        <SelectionModal title={choixEngraissement ? CATEGORIES_LABELS[choixEngraissement] : "Changer la catégorie"} onClose={() => { if (!saving) setOpen(false); }} maxWidth="sm">
          <div className="p-4">
            <p className="text-xs text-gray-500 mb-3">
              Catégorie actuelle : <strong>{currentLabel}</strong>
              {!categorie && <span className="ml-1 text-gray-400">(automatique)</span>}
            </p>
            {erreur && <p role="alert" className="mb-2 text-sm text-red-700">{erreur}</p>}
            {choixEngraissement ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">{choixEngraissement === "ENGRAISSEMENT" ? "Enregistre le début de l’engraissement aujourd’hui." : "La décision sera notée dans la frise de vie. Le suivi vaccinal se poursuit."}</p>
                <label className="block text-sm font-medium text-gray-800" htmlFor="motif-engraissement">Motif (facultatif)</label>
                <textarea id="motif-engraissement" value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} rows={3}
                  placeholder="Ex. problème de reproduction, caractère, aplombs…" className="w-full rounded-xl border border-gray-300 p-3 text-base" disabled={saving}/>
                <div className="flex gap-2">
                  <button type="button" className="flex-1 rounded-xl border border-gray-300 px-3 py-3 text-sm" disabled={saving} onClick={() => { setChoixEngraissement(null); setErreur(""); }}>Retour</button>
                  <button type="button" className="flex-1 rounded-xl bg-green-700 px-3 py-3 text-sm font-semibold text-white disabled:opacity-50" disabled={saving} onClick={() => changeCategorie(choixEngraissement, motif.trim())}>{saving ? "Enregistrement…" : "Confirmer"}</button>
                </div>
              </div>
            ) : <>
            {currentCat !== "ENGRAISSEMENT" && <p className="mb-2 text-xs text-gray-600">Choisir Engraissement enregistre son début à la date du jour.</p>}
            <div className="space-y-2">
              {categorie && (
                <button
                  onClick={() => changeCategorie(null)}
                  disabled={saving}
                  className="w-full py-3 rounded-xl text-sm font-medium border-2 border-dashed border-gray-300 text-gray-500 hover:border-gray-400 transition-colors"
                >
                  Réinitialiser (automatique)
                </button>
              )}
              {cats.map((cat) => (
                <button
                  key={cat}
                  onClick={() => { if (cat === "A_ENGRAISSER" || cat === "ENGRAISSEMENT") { setChoixEngraissement(cat); setMotif(""); setErreur(""); } else void changeCategorie(cat); }}
                  disabled={saving || cat === currentCat}
                  className={`w-full py-3 rounded-xl text-sm font-semibold border-2 transition-colors ${
                    cat === currentCat
                      ? "border-green-600 bg-green-50 text-green-800"
                      : "border-gray-200 text-gray-700 hover:border-gray-300 bg-white"
                  }`}
                >
                  {sexbov === "F" ? "♀" : "♂"} {CATEGORIES_LABELS[cat]}
                  {cat === currentCat && <span className="ml-2 text-green-600 text-xs">✓ Actuelle</span>}
                </button>
              ))}
            </div>
            </>}
          </div>
        </SelectionModal>
      ), document.body)}
    </>
  );
}
