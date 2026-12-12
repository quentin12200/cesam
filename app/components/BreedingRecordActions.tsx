"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import RecordActionsMenu from "@/components/RecordActionsMenu";
import { bullNumbers, bullPickerMatches, type BullPickerIdentity } from "@/lib/bull-picker";

interface Props {
  id: string;
  type: string;
  date: string;
  version: string;
  bullId: string | null;
  bullName: string | null;
  linkedCalving: boolean;
  dateLocked: boolean;
}

type Bull = BullPickerIdentity & { id: string; present: boolean };

function bullLabel(bull: Bull) {
  const { number, work } = bullNumbers(bull);
  const label = bull.nopere || number || work || (bull.nupere.startsWith("A_COMPLETER_") ? "Taureau à compléter" : bull.nupere);
  return [label, number, work].filter((value, i, all) => value && all.indexOf(value) === i).join(" · ");
}

export default function BreedingRecordActions(props: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(props.date);
  const [selection, setSelection] = useState(props.bullId);
  const [query, setQuery] = useState("");
  const [bulls, setBulls] = useState<Bull[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const endpoint = `/api/saillies/${encodeURIComponent(props.id)}`;
  const isIA = props.type === "IA";

  useEffect(() => {
    if (!editing) return;
    const controller = new AbortController();
    fetch("/api/taureaux", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const payload: unknown = await response.json();
      const list = payload && typeof payload === "object" && "taureaux" in payload ? payload.taureaux : null;
      if (!Array.isArray(list)) throw new Error();
      setBulls(list);
      setLoaded(true);
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [editing]);

  function open() {
    setDate(props.date);
    setSelection(props.bullId);
    setQuery("");
    setLoaded(false);
    setLoadError(false);
    setError("");
    setNotice("");
    setEditing(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const payload = {
      version: props.version,
      ...(!props.dateLocked && date !== props.date ? { date } : {}),
      ...(selection !== props.bullId ? { taureauId: selection } : {}),
    };
    try {
      const result = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!result.ok) {
        const response = await result.json().catch(() => ({}));
        throw new Error(response.error || "La correction n’a pas été enregistrée.");
      }
      setEditing(false);
      setNotice(isIA ? "Insémination corrigée." : "Saillie corrigée.");
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "La correction n’a pas été enregistrée.");
    } finally { setSaving(false); }
  }

  const matching = bulls.filter(bull => bullPickerMatches(bull, query)).sort((a, b) => bullLabel(a).localeCompare(bullLabel(b), "fr", { numeric: true }));
  const selected = bulls.find(bull => bull.id === selection);
  const changed = (!props.dateLocked && date !== props.date) || selection !== props.bullId;

  return (
    <div className="mt-1.5">
      {!editing && (
        <RecordActionsMenu
          onEdit={props.linkedCalving ? undefined : open}
          editLabel={isIA ? "Modifier cette insémination" : "Modifier cette saillie"}
          actions={[{
            label: isIA ? "Supprimer cette insémination" : "Supprimer cette saillie",
            tone: "danger",
            disabled: props.linkedCalving,
            confirmMessage: "Supprimer cette saillie et la gestation liée ?",
            onSelect: async () => {
              const res = await fetch(endpoint, { method: "DELETE" });
              if (res.ok) router.refresh();
              else setError("Suppression impossible.");
            },
          }]}
        />
      )}
      {editing && (
        <form className="mt-2 space-y-3 rounded-lg border border-green-200 bg-green-50 p-3" onSubmit={save}>
          <h4 className="font-semibold">{isIA ? "Modifier l’insémination" : "Modifier la saillie"}</h4>
          <label className="block font-medium">
            Date
            <input type="date" disabled={saving || props.dateLocked} value={date} required onChange={event => setDate(event.target.value)} className="mt-1 block min-h-11 w-full rounded-md border bg-white px-2 text-base" />
          </label>
          {props.dateLocked && <p className="text-sm text-gray-700">Date protégée : une échographie, une estimation ou un terme est déjà lié.</p>}
          <div className="space-y-1">
            <p className="font-medium">Taureau : {selected ? bullLabel(selected) : selection === props.bullId ? (props.bullName ?? "Non renseigné") : "Non renseigné"}</p>
            <label className="block">
              <span className="sr-only">Rechercher un taureau par nom ou numéro</span>
              <input type="search" placeholder="Nom ou numéro du taureau" disabled={saving} value={query} onChange={event => setQuery(event.target.value)} className="min-h-11 w-full rounded-md border bg-white px-2 text-base" />
            </label>
            {query.trim() && loaded && (
              <div className="max-h-44 overflow-y-auto rounded-md border bg-white">
                {matching.length === 0 && <p className="p-2 text-sm text-gray-700">Aucun taureau trouvé.</p>}
                {matching.map(bull => (
                  <button type="button" disabled={saving} key={bull.id} onClick={() => {setSelection(bull.id); setQuery("");}} className="block min-h-11 w-full border-b px-2 text-left last:border-none hover:bg-green-100">
                    {bullLabel(bull)}
                  </button>
                ))}
              </div>
            )}
            {loadError && <p className="text-sm text-red-700">Liste des taureaux indisponible. Tu peux toujours corriger la date.</p>}
            {query.trim() && !loaded && !loadError && <p role="status">Chargement des taureaux…</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={!changed || saving} className="min-h-11 rounded-lg bg-green-800 px-3 font-semibold text-white disabled:opacity-50">Enregistrer la correction</button>
            <button type="button" disabled={saving} className="min-h-11 rounded-lg border bg-white px-3" onClick={() => {setEditing(false); setError("");}}>Annuler</button>
          </div>
        </form>
      )}
      {props.linkedCalving && <p className="text-xs text-gray-600">Vêlage lié : modification depuis l’historique concerné.</p>}
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-1 text-sm text-green-800">{notice}</p>}
    </div>
  );
}
