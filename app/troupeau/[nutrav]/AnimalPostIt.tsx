"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, StickyNote } from "lucide-react";
import { ANIMAL_POST_IT_MAX_LENGTH, RAPPEL_VELAGE_JOURS, type AnimalPostIt as PostIt } from "@/lib/animal-post-it";

const papier = "relative block rounded-tl-md rounded-tr-md rounded-bl-md bg-[#f7edce] text-[#3a2a12] shadow-sm";
const coinReplie = <span aria-hidden="true" className="pointer-events-none absolute right-0 bottom-0 size-2 bg-[#d7c499] [clip-path:polygon(0_0,100%_0,0_100%)]" />;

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

  if (!editing && !postIt) {
    return (
      <button ref={editButton} type="button" onClick={edit}
        aria-label="Ajouter un post-it"
        className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
        <StickyNote size={16} aria-hidden="true" className="shrink-0" />
        Post-it
      </button>
    );
  }

  if (!editing && postIt) {
    return (
      <button ref={editButton} type="button" onClick={edit}
        className={`${papier} min-h-11 w-fit max-w-full px-3 py-2 text-left hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current sm:max-w-xs`}>
        {coinReplie}
        <span className="flex items-start gap-1.5 sm:gap-2">
          <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm font-semibold leading-snug">{postIt.texte}</span>
          <Pencil size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="sr-only">Modifier le post-it</span>
        </span>
        {postIt.rappelVelage && <span className="mt-1 block text-xs font-semibold">Rappel à J−{RAPPEL_VELAGE_JOURS}</span>}
      </button>
    );
  }

  return (
    <section aria-label="Post-it épinglé" className={`${papier} w-full max-w-sm px-3 py-3`}>
      {coinReplie}
      <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault();
        if (texte.trim()) void save({ texte: texte.trim(), rappelVelage: isFemelle && rappelVelage });
      }}>
        <label htmlFor={champ} className="block text-sm font-bold">Post-it</label>
        <textarea id={champ} value={texte} onChange={(event) => setTexte(event.target.value)} required autoFocus
          disabled={saving} maxLength={ANIMAL_POST_IT_MAX_LENGTH} rows={2}
          className="w-full rounded-xl border border-amber-300 bg-white p-2 text-base"
          placeholder={isFemelle ? "Ex. Attention, peut charger au vêlage" : "Une information à garder sous les yeux"} />
        {isFemelle && (
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={rappelVelage} disabled={saving} onChange={(event) => setRappelVelage(event.target.checked)}
              className="size-5 shrink-0 accent-amber-800" />
            Rappeler {RAPPEL_VELAGE_JOURS} jours avant le terme prévu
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
    </section>
  );
}
