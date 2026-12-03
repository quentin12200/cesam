"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseSaleUnitPrice, toggleAnimalSelection } from "@/lib/grouped-sale";

interface Vente {
  id: string;
  mode: "VIF" | "CARCASSE";
  numero: string;
  nom: string | null;
  date: string;
  acheteur: string | null;
}

export default function PrixGroupes({ ventes }: { ventes: Vente[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Vente["mode"]>(ventes.some((vente) => vente.mode === "VIF") ? "VIF" : "CARCASSE");
  const [ids, setIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [prix, setPrix] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const disponibles = ventes.filter((vente) => !saved.includes(vente.id));
  const duMode = disponibles.filter((vente) => vente.mode === mode);
  const selection = duMode.filter((vente) => ids.includes(vente.id)).map((vente) => vente.id);
  const visibles = duMode.filter((vente) => [vente.numero, vente.nom, vente.acheteur, new Date(vente.date).toLocaleDateString("fr-FR", { timeZone: "UTC" })]
    .some((value) => value?.toLocaleLowerCase("fr").includes(search.trim().toLocaleLowerCase("fr"))));
  const validPrice = parseSaleUnitPrice(prix);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selection.length || selection.length > 200 || validPrice === null || pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/sorties/prix-groupes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selection, mode, prix }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) router.refresh();
        throw new Error(result.error ?? "Impossible d’enregistrer les prix.");
      }
      setSaved((current) => [...current, ...selection]);
      setIds([]);
      setPrix("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d’enregistrer les prix.");
    } finally { setPending(false); }
  }

  return (
    <div className="mb-3 space-y-2">
      {saved.length > 0 && <p role="status" className="text-sm text-green-800">Prix complété pour {saved.length} vente{saved.length > 1 ? "s" : ""}.</p>}
      {disponibles.length > 0 && <button type="button" aria-expanded={open} aria-controls="prix-manquants" onClick={() => {
        if (!open && !duMode.length) setMode(disponibles[0].mode);
        setOpen(!open);
        setError("");
      }} disabled={pending} className="min-h-11 rounded-lg border border-green-300 px-3 text-sm font-semibold text-green-800">
        Compléter les prix manquants ({disponibles.length})
      </button>}
      {open && <form id="prix-manquants" onSubmit={submit} className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-3">
        <p className="text-sm text-gray-700">Coche les animaux vendus au même prix par kg. Les prix déjà saisis ne seront pas modifiés.</p>
        <fieldset disabled={pending} className="space-y-3 disabled:opacity-70">
          <label className="block text-sm font-medium">Mode de vente
            <select value={mode} onChange={(e) => {
              setMode(e.target.value as Vente["mode"]); setIds([]); setPrix(""); setError("");
            }} className="ml-2 min-h-11 rounded border bg-white px-2">
              <option value="VIF">Vif</option>
              <option value="CARCASSE">Carcasse</option>
            </select>
          </label>
          <input type="search" aria-label="Chercher une vente sans prix" placeholder="Numéro, date ou marchand…" value={search} onChange={(e) => setSearch(e.target.value)}
            className="min-h-11 w-full rounded border bg-white px-2 text-sm" />
          <div className="max-h-64 overflow-auto rounded border bg-white px-2">
            {visibles.length ? visibles.map((vente) => <label key={vente.id} className="flex min-h-11 items-center gap-2 border-b py-1 text-sm last:border-b-0">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={ids.includes(vente.id)} onChange={() => setIds((current) => toggleAnimalSelection(current, vente.id))} />
              <span><strong>{vente.numero}</strong>{vente.nom ? ` · ${vente.nom}` : ""}<br />
                <span className="text-xs text-gray-600">{new Date(vente.date).toLocaleDateString("fr-FR", { timeZone: "UTC" })}{vente.acheteur ? ` · ${vente.acheteur}` : ""}</span>
              </span>
            </label>) : <p className="py-2 text-sm text-gray-600">Aucune vente sans prix pour cette recherche.</p>}
          </div>
          <label className="block text-sm font-medium">Prix commun (€/kg {mode === "VIF" ? "vif" : "carcasse"})
            <input inputMode="decimal" value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="Ex. 6,00"
              className="mt-1 block min-h-11 w-full rounded border bg-white px-2" />
          </label>
          <button type="submit" disabled={!selection.length || selection.length > 200 || validPrice === null || pending}
            className="min-h-11 rounded-lg bg-green-700 px-3 text-sm font-semibold text-white disabled:opacity-50">
            {pending ? "Enregistrement…" : `Appliquer à ${selection.length} vente${selection.length === 1 ? "" : "s"}`}
          </button>
          {selection.length > 200 && <p className="text-sm text-red-700">Sélectionne au maximum 200 ventes à la fois.</p>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </form>}
    </div>
  );
}
