"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { dureeEngraissement } from "@/lib/animal-finishing.mjs";

type Props = {
  nutrav: string;
  debut: { jour: string; confirme: boolean } | null;
  fin: string | null;
  naissance: string;
  aujourdHui: string;
  sorti: boolean;
};

export default function EngraissementFiche({ nutrav, debut, fin, naissance, aujourdHui, sorti }: Props) {
  const router = useRouter();
  const [modifier, setModifier] = useState(false);
  const [jour, setJour] = useState(debut?.jour ?? "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const jours = debut?.confirme ? dureeEngraissement(debut.jour, fin) : null;

  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCours) return;
    setEnCours(true);
    setErreur("");
    try {
      const response = await fetch(`/api/animaux/${encodeURIComponent(nutrav)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateDebutEngraissement: jour }),
      });
      if (!response.ok) {
        const message = await response.json().catch(() => null);
        throw new Error(message?.error ?? "Impossible d’enregistrer la date.");
      }
      setModifier(false);
      router.refresh();
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Impossible d’enregistrer la date.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section aria-label="Suivi de l’engraissement" className="mb-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="font-semibold">
          {debut?.confirme ? (sorti ? "Engraissement commencé le " : "En engraissement depuis le ") : debut ? "Classée en engraissement le " : "Début d’engraissement à renseigner"}
          {debut && <time dateTime={debut.jour}>{debut.jour.split("-").reverse().join("/")}</time>}
          {jours !== null && <span className="whitespace-nowrap"> · {jours} {jours === 1 ? "jour" : "jours"}{sorti && " jusqu’à la sortie"}</span>}
        </p>
        {!modifier && <button type="button" className="min-h-9 font-semibold underline" onClick={() => { setErreur(""); setModifier(true); }}>
          {debut?.confirme ? "Modifier la date" : debut ? "Confirmer la date réelle" : "Renseigner la date"}
        </button>}
      </div>
      {modifier && (
        <form className="mt-1 flex flex-wrap items-end gap-2" onSubmit={enregistrer}>
          <label className="grid gap-1 text-xs font-semibold">
            Date réelle de début
            <input type="date" required min={naissance} max={fin ?? aujourdHui} value={jour}
              onChange={event => setJour(event.target.value)} className="min-h-10 rounded-lg border border-emerald-200 bg-white px-2 text-sm" />
          </label>
          <button type="submit" disabled={enCours} className="min-h-10 rounded-lg bg-emerald-800 px-3 font-semibold text-white disabled:opacity-60">Enregistrer</button>
          <button type="button" disabled={enCours} onClick={() => { setJour(debut?.jour ?? ""); setModifier(false); }}
            className="min-h-10 px-2 font-semibold">Annuler</button>
          {erreur && <p role="alert" className="w-full text-rose-800">{erreur}</p>}
        </form>
      )}
    </section>
  );
}
