"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function BreedingDateEditor({ id, date }: { id: string; date: string }) {
  const router = useRouter();
  const fieldId = useId();
  const initialDate = date.slice(0, 10);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialDate);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || value === initialDate) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/saillies/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: value, previousDate: date }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "La date n’a pas pu être enregistrée.");
      }
      setEditing(false);
      setMessage("Date enregistrée.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La date n’a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      {editing ? (
        <form onSubmit={save} className="space-y-2 py-2">
          <label htmlFor={fieldId} className="block text-sm font-medium text-slate-800">Date de l’acte</label>
          <div className="flex flex-wrap gap-2">
            <input id={fieldId} type="date" required value={value}
              onChange={(event) => setValue(event.target.value)} disabled={saving}
              className="min-h-11 rounded-lg border border-slate-300 px-2 text-sm" />
            <button type="submit" disabled={saving || value === initialDate}
              className="min-h-11 rounded-lg bg-green-800 px-3 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
            <button type="button" disabled={saving} onClick={() => { setEditing(false); setMessage(""); }}
              className="min-h-11 px-2 text-sm text-slate-700">Annuler</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => { setValue(initialDate); setEditing(true); setMessage(""); }}
          className="min-h-11 text-sm font-semibold text-green-800 underline underline-offset-2">Corriger la date</button>
      )}
      <p role="status" className={message ? "pb-2 text-sm text-slate-700" : "sr-only"}>{message}</p>
    </div>
  );
}
