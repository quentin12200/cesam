"use client";

import { useEffect, useState } from "react";
import MedicamentPicker, { type MedicamentOption } from "@/app/sanitaire/nouvel-evenement/MedicamentPicker";
import type { LigneCatalogueOrdonnance } from "@/lib/ordonnance-catalogue";
import StructuredPackagingEditor from "./StructuredPackagingEditor";

export type ProduitOrdonnance = MedicamentOption & { voieExtraite: string; conditionnement: string; aliases?: string[] };
export type BrouillonCatalogue = LigneCatalogueOrdonnance & { nom: string };

export function useCatalogueOrdonnance(ouvert = true) {
  const [produits, setProduits] = useState<ProduitOrdonnance[] | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    if (!ouvert || produits) return;
    const controller = new AbortController();
    fetch("/api/ordonnances/catalogue", { signal: controller.signal }).then(async (res) => {
      if (!res.ok) throw new Error();
      const data: unknown = await res.json();
      if (!Array.isArray(data)) throw new Error();
      setProduits(data);
    }).catch(() => {
      if (!controller.signal.aborted) setErreur("Pharmacie inaccessible. Rouvre le formulaire pour réessayer.");
    });
    return () => controller.abort();
  }, [ouvert, produits]);
  return { produits, erreur };
}

export function brouillonDepuisPharmacie(produit: ProduitOrdonnance): BrouillonCatalogue {
  return {
    medicamentId: produit.id,
    nom: produit.nom,
    voieExtraite: produit.voieExtraite || null,
    conditionnement: produit.conditionnement || null,
  };
}

export default function CatalogueOrdonnance({
  produits, erreur, lignes, exclus = [], setLignes,
}: {
  produits: ProduitOrdonnance[] | null;
  erreur: string;
  lignes: BrouillonCatalogue[];
  exclus?: string[];
  setLignes: (lignes: BrouillonCatalogue[]) => void;
}) {
  const [recherche, setRecherche] = useState(false);
  const exclusNom = new Set(exclus.map((nom) => nom.trim().toLocaleUpperCase("fr")));
  const disponibles = produits?.filter((p) => !exclusNom.has(p.nom.toLocaleUpperCase("fr")) && !lignes.some((l) => l.medicamentId === p.id));
  const modifier = (id: string, patch: Partial<BrouillonCatalogue>) => {
    setLignes(lignes.map((l) => l.medicamentId === id ? { ...l, ...patch } : l));
  };
  return <div className="space-y-2">
    {lignes.map((ligne) => <div key={ligne.medicamentId} className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">{ligne.nom}</p>
        <button type="button" className="min-h-10 px-2 text-sm text-gray-700 underline" onClick={() => setLignes(lignes.filter((l) => l.medicamentId !== ligne.medicamentId))}>Retirer</button>
      </div>
      {(ligne.voieExtraite || ligne.conditionnement) && <p className="mb-1 text-xs text-gray-600">
        {[ligne.voieExtraite, ligne.conditionnement].filter(Boolean).join(" · ")}
      </p>}
      <details>
        <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium text-green-800">Vérifier ou ajuster</summary>
        <label className="mb-2 block text-sm">Voie
          <input value={ligne.voieExtraite ?? ""} onChange={(e) => modifier(ligne.medicamentId, { voieExtraite: e.target.value })} className="block min-h-11 w-full rounded-lg border px-3 text-base" />
        </label>
        <StructuredPackagingEditor value={ligne.conditionnement ?? ""} onChange={(conditionnement) => modifier(ligne.medicamentId, { conditionnement })} />
      </details>
    </div>)}
    {recherche ? (
      <div>
        {erreur ? <p role="alert" className="text-sm text-red-700">{erreur}</p> : disponibles ? <MedicamentPicker
          medicaments={disponibles} value={null} onChange={(choisi) => {
            const produit = disponibles.find((m) => m.id === choisi?.id);
            if (!produit) return;
            setLignes([...lignes, brouillonDepuisPharmacie(produit)]);
            setRecherche(false);
          }}
        /> : <p role="status" className="text-sm">Chargement de la pharmacie…</p>}
        <button type="button" onClick={() => setRecherche(false)} className="min-h-10 text-sm text-gray-600 underline">Fermer la recherche</button>
      </div>
    ) : <button type="button" onClick={() => setRecherche(true)} className="min-h-11 rounded-lg border border-green-800 px-3 text-sm font-semibold text-green-900">
      + Ajouter un médicament
    </button>}
  </div>;
}
