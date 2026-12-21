"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pin, Plus } from "lucide-react";
import { ANIMAL_POST_IT_MAX_LENGTH, type AnimalPostIt as PostIt } from "@/lib/animal-post-it";

export default function AnimalPostIt({ nutrav, initial, isFemelle }: {
  nutrav: string;
  initial: PostIt | null;
  isFemelle: boolean;
}) {
  const router = useRouter();
  const [postIt, setPostIt] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [texte, setTexte] = useState("");
  const [rappelVelage, setRappelVelage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const champ = useId();

  function edit() {
    setTexte(postIt?.texte ?? "");
    setRappelVelage(postIt?.rappelVelage ?? false);
    setError("");
    setEditing(true);
  }

  function close() {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function save(next: PostIt | null) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/animaux/${encodeURIComponent(nutrav)}/post-it`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postIt: next }),
      });
      if (!response.ok) throw new Error();
      const data: { postIt: PostIt | null } = await response.json();
      setPostIt(data.postIt);
      close();
      router.refresh();
    } catch {
      setError("Enregistrement non confirmé. Tu peux réessayer.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (!postIt && !editing) {
    return (
      <button ref={editButton} type="button" onClick={edit}
        className="mx-3 mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-emerald-900 hover:bg-emerald-50">
        <Plus size={16} aria-hidden="true" /> Ajouter un post-it
      </button>
    );
  }

  return (
    <section aria-label="Post-it épinglé" className="mx-2 mt-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 sm:mx-3 sm:px-4">
      {editing ? (
        <form className="space-y-2 py-1" onSubmit={(event) => {
          event.preventDefault();
          if (texte.trim()) void save({ texte: texte.trim(), rappelVelage: isFemelle && rappelVelage });
        }}>
          <label htmlFor={champ} className="flex items-center gap-2 text-sm font-bold">
            <Pin size={16} aria-hidden="true" /> Post-it
          </label>
          <textarea id={champ} value={texte} onChange={(event) => setTexte(event.target.value)} required autoFocus
            disabled={saving} maxLength={ANIMAL_POST_IT_MAX_LENGTH} rows={2}
            className="w-full rounded-xl border border-amber-300 bg-white p-2 text-base"
            placeholder={isFemelle ? "Ex. Attention, peut charger au vêlage" : "Une information à garder sous les yeux"} />
          {isFemelle && (
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={rappelVelage} disabled={saving} onChange={(event) => setRappelVelage(event.target.checked)}
                className="size-5 shrink-0 accent-amber-800" />
              Rappeler à la saisie du vêlage
            </label>
          )}
          {error && <p role="alert" className="text-sm font-bold text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={saving || !texte.trim()}
              className="min-h-11 rounded-xl bg-emerald-900 px-3 text-sm font-bold text-white disabled:opacity-50">
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
            <button type="button" onClick={close} disabled={saving} className="min-h-11 rounded-xl px-2 text-sm font-semibold hover:bg-amber-100">Annuler</button>
            {postIt && (
              <button type="button" disabled={saving} onClick={() => {
                if (window.confirm("Retirer le post-it de cette fiche ?")) void save(null);
              }} className="min-h-11 rounded-xl px-2 text-sm font-semibold text-red-800 hover:bg-amber-100">Retirer</button>
            )}
          </div>
        </form>
      ) : postIt && (
        <div className="flex items-start gap-2">
          <Pin size={17} aria-hidden="true" className="mt-2 shrink-0" />
          <div className="min-w-0 flex-1 py-1">
            <p className="whitespace-pre-wrap break-words text-base font-semibold">{postIt.texte}</p>
            {postIt.rappelVelage && <p className="text-xs font-medium text-amber-900">Rappel au vêlage</p>}
          </div>
          <button ref={editButton} type="button" onClick={edit} aria-label="Modifier le post-it"
            className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-bold hover:bg-amber-100">Modifier</button>
        </div>
      )}
    </section>
  );
}
