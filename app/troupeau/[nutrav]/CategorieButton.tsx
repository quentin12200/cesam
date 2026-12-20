"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "lucide-react";
import SelectionModal from "@/components/SelectionModal";
import {
  getCategorieLabel,
  getCategorieColor,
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
  dates?: {jour:string; manqueTarissement:boolean; debutConnu:boolean};
  enregistrerDateAction?: (type:"tarissement"|"engraissement", jour:string)=>Promise<string>;
}

export default function CategorieButton({ nutrav, sexbov, danais, estGenisse, categorie, dates, enregistrerDateAction }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [typeDate, setTypeDate] = useState<"tarissement"|"engraissement"|null>(null);
  const [jour, setJour] = useState("");
  const [erreur, setErreur] = useState("");
  function ouvrirDate(type:"tarissement"|"engraissement") {
    setJour(type==="engraissement" && categorie!=="ENGRAISSEMENT" ? dates?.jour ?? "" : "");
    setErreur(""); setTypeDate(type); setOpen(false);
  }
  async function confirmer() {
    if (!typeDate || !enregistrerDateAction || saving) return;
    setSaving(true);
    try {
      const message = await enregistrerDateAction(typeDate, jour);
      if (message) { setErreur(message); return; }
      setTypeDate(null);
      router.refresh();
    } catch {setErreur("Enregistrement impossible. Vérifie la date et réessaie.");}
    finally {setSaving(false);}
  }
  const cats = getCategoriesDisponibles(sexbov);
  const currentLabel = getCategorieLabel(sexbov, new Date(danais), estGenisse, categorie);
  const currentCat = (categorie as CategorieAnimal | null) ?? null;

  async function changeCategorie(newCat: CategorieAnimal | null) {
    setSaving(true);
    try {
      await fetch(`/api/animaux/${nutrav}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categorie: newCat }),
      });
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-600 hover:border-green-400 hover:text-green-700 transition-colors shadow-sm"
      >
        <Tag size={12} />
        Changer catégorie
      </button>

      {dates?.manqueTarissement && <button type="button" className="text-xs font-semibold text-emerald-800 underline" onClick={()=>ouvrirDate("tarissement")}>Dater le tarissement</button>}
      {dates && categorie==="ENGRAISSEMENT" && !dates.debutConnu && <button type="button" className="text-xs font-semibold text-emerald-800 underline" onClick={()=>ouvrirDate("engraissement")}>Dater le début d’engraissement</button>}
      {dates && typeDate && <SelectionModal title={typeDate==="tarissement" ? "Date de tarissement" : "Début d’engraissement"} onClose={()=>{if(!saving)setTypeDate(null);}} maxWidth="sm">
        <div className="space-y-3 p-4 text-sm">
          <label className="block">Date réelle pour le {nutrav}
            <input type="date" value={jour} min={danais.slice(0,10)} max={dates.jour} onChange={e=>setJour(e.target.value)} className="mt-1 block w-full rounded-lg border p-2"/>
          </label>
          {erreur && <p role="alert" className="text-red-700">{erreur}</p>}
          <button type="button" disabled={!jour || saving} className="min-h-11 w-full rounded-xl bg-emerald-900 text-white disabled:opacity-50" onClick={confirmer}>
            {typeDate==="engraissement" && categorie!=="ENGRAISSEMENT" ? "Passer en engraissement" : "Enregistrer la date"}
          </button>
        </div>
      </SelectionModal>}
      {open && (
        <SelectionModal title="Changer la catégorie" onClose={() => setOpen(false)} maxWidth="sm">
          <div className="p-4">
            <p className="text-xs text-gray-500 mb-3">
              Catégorie actuelle : <strong>{currentLabel}</strong>
              {!categorie && <span className="ml-1 text-gray-400">(automatique)</span>}
            </p>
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
                  onClick={() => dates && cat === "ENGRAISSEMENT" ? ouvrirDate("engraissement") : changeCategorie(cat)}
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
          </div>
        </SelectionModal>
      )}
    </>
  );
}
