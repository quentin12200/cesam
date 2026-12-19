"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

type Capteur = { id: string; numero: number; actif: boolean; animalNutrav: string | null };

export default function CapteurAttributionRapide({ vache, capteurs }: {
  vache: { nutrav: string; nobovi: string | null };
  capteurs: Capteur[];
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [capteurId, setCapteurId] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [actualisation, startTransition] = useTransition();
  const dejaAttribue = capteurs.find((c) => c.actif && c.animalNutrav === vache.nutrav);
  const disponibles = capteurs.filter((c) => !c.actif);
  const nom = vache.nobovi ? `${vache.nutrav} · ${vache.nobovi}` : vache.nutrav;

  async function attribuer(event: React.FormEvent) {
    event.preventDefault();
    if (enCours || actualisation || !disponibles.some((c) => c.id === capteurId)) return;
    setEnCours(true);
    setErreur("");
    try {
      const res = await fetch(`/api/capteurs/${encodeURIComponent(capteurId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "attribuer", nutrav: vache.nutrav, nom: vache.nobovi }),
      });
      if (!res.ok) {
        const result = await res.json();
        setErreur(result.error || "Impossible d’attribuer le capteur.");
        if (res.status === 409) startTransition(() => router.refresh());
        return;
      }
      startTransition(() => router.refresh());
      dialog.current?.close();
    } catch {
      setErreur("Impossible d’attribuer le capteur. Vérifie ta connexion et réessaie.");
    } finally {
      setEnCours(false);
    }
  }

  if (dejaAttribue) {
    return (
      <span className="inline-flex size-11 items-center justify-center" title={`Capteur ${dejaAttribue.numero}`}>
        <span className="sr-only">Capteur </span>
        <span className="min-w-7 max-w-10 truncate rounded-full bg-green-100 px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-green-900">
          {dejaAttribue.numero}
        </span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Attribuer un capteur à ${nom}`}
        title="Attribuer un capteur"
        disabled={enCours || actualisation}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-green-800 hover:bg-green-100 disabled:opacity-50"
        onClick={() => { setErreur(""); setCapteurId(""); dialog.current?.showModal(); }}
      >
        <Plus size={19} aria-hidden="true" />
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { if (enCours) event.preventDefault(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-gray-200 bg-white p-4 text-left text-gray-900 shadow-xl backdrop:bg-black/35">
        <h4 id={titleId} className="font-semibold">Capteur pour {nom}</h4>
        <form className="mt-3 space-y-3" onSubmit={attribuer}>
          {disponibles.length ? (
            <label className="block text-sm">
              Capteur disponible
              <select value={capteurId} onChange={(event) => setCapteurId(event.target.value)} disabled={enCours}
                className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base">
                <option value="">Choisir un capteur</option>
                {disponibles.map((c) => <option key={c.id} value={c.id}>Capteur {c.numero}</option>)}
              </select>
            </label>
          ) : <p className="text-sm text-gray-600">Aucun capteur disponible.</p>}
          {erreur && <p role="alert" className="text-sm text-red-700">{erreur}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={enCours} onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg px-3 text-sm hover:bg-gray-100">Fermer</button>
            {disponibles.length > 0 && (
              <button type="submit" disabled={!capteurId || enCours || actualisation || !disponibles.some((c) => c.id === capteurId)}
                className="min-h-11 rounded-lg bg-green-700 px-3 text-sm font-semibold text-white disabled:opacity-50">Attribuer</button>
            )}
          </div>
        </form>
      </dialog>
    </>
  );
}
