"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, X, Check } from "lucide-react";
import Link from "next/link";
import { DISMISSAL_KEY, lireAnnulations } from "@/lib/vaccine-dismissal";
const dismissalEvent = "cesam:vaccins:annulations-change";

type ActionTerrain = { noteId?: string; key: string; label: string; detail: string; priority: number; href: string; saisieHref: string | null; decisionKey: string | null };

export default function TerrainActions({ actions, vaccinsARevoir, vaccinsHref, echo, traitementHref }: {
  echo?: React.ReactNode; actions: ActionTerrain[]; vaccinsARevoir: boolean; vaccinsHref: string; reproHref: string; traitementHref: string | null;
}) {
  const [decisions, setDecisions] = useState<Set<string> | null>(null);
  const [message, setMessage] = useState("");
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<ActionTerrain | null>(null);
  const router = useRouter();
  const [saving,setSaving] = useState(false);
  async function terminer(noteId:string, fait:boolean) {
    setSaving(true);
    try {
      const response = await fetch("/api/notes-terrain/"+encodeURIComponent(noteId), {
        method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify({traitee:true})
      });
      if (!response.ok) throw new Error();
      setMessage(fait ? "Rappel de pesée traité." : "Rappel de pesée annulé.");
      router.refresh();
    } catch {setMessage("Impossible de retirer le rappel.");}
    finally {setSaving(false);}
  }
  function annuler(action: ActionTerrain) {
    if (action.noteId) {dialog.current?.close(); void terminer(action.noteId,false);return;}
    const key = action.decisionKey;
    if (!key) return;
    dialog.current?.close();
    try {
      const next = lireAnnulations(localStorage.getItem(DISMISSAL_KEY));
      next.add(key);
      localStorage.setItem(DISMISSAL_KEY, JSON.stringify([...next]));
      setDecisions(next);
      window.dispatchEvent(new Event(dismissalEvent));
      setMessage("Échéance annulée · " + action.label);
    } catch {
      setMessage("Impossible d’enregistrer l’annulation sur cet appareil.");
    }
  }
  useEffect(() => {
    const refresh = () => {
      try { setDecisions(lireAnnulations(localStorage.getItem(DISMISSAL_KEY))); }
      catch { setDecisions(new Set()); }
    };
    const onStorage = (event: StorageEvent) => { if (event.key === DISMISSAL_KEY || event.key === null) refresh(); };
    refresh();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", onStorage);
    window.addEventListener(dismissalEvent, refresh);
    return () => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(dismissalEvent, refresh);
    };
  }, []);
  // Pas d'alerte vaccinale affichée avant d'avoir lu les annulations de cet appareil.
  const visibles = actions.filter((action) => !action.decisionKey || (decisions && !decisions.has(action.decisionKey)));

  return (
    <div id="actions-essentielles" className="min-w-0 scroll-mt-24 rounded-xl bg-slate-50 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h4 className="flex items-center gap-2 text-xl font-bold tracking-tight text-emerald-950"><CalendarDays size={21} aria-hidden="true"/>{visibles.length && visibles.every(a => a.priority === 2) ? "À venir" : "À faire"}</h4>
        {traitementHref && <Link href={traitementHref} className="inline-flex min-h-11 items-center text-xs font-semibold text-green-800 hover:underline">+ Traitement</Link>}
      </div>
      {visibles.length ? (
        <>
          <ul className="divide-y divide-slate-200">
            {(expanded ? visibles : visibles.slice(0, 3)).map((action) => (
              <li key={action.key} className="flex items-center gap-1">
                {action.key.startsWith("echo-") && echo ? echo : (<>
                <Link
                  href={action.saisieHref ?? action.href}
                  aria-label={action.saisieHref ? "Ouvrir la saisie · " + action.label : undefined}
                  title={action.saisieHref ? "Ouvrir le formulaire prérempli" : undefined}
                  className="flex min-w-0 flex-1 min-h-11 items-center justify-between gap-2 py-1.5 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-green-800 underline underline-offset-2">{action.label}</span>
                    <span className={action.priority === 0 ? "block font-semibold text-red-800" : "block text-slate-700"}>{action.detail}</span>
                  </span>
                  {action.saisieHref && <span className="shrink-0 rounded bg-green-100 px-1.5 py-0.5 text-xs font-semibold text-green-900">Saisir</span>}
                </Link>
                {action.noteId && <button type="button" disabled={saving} className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-emerald-800 hover:bg-emerald-100" title="Marquer le rappel comme traité" aria-label="Marquer le rappel comme traité" onClick={()=>{if(action.noteId && window.confirm("Retirer ce rappel comme traité ? Aucun poids ne sera saisi.")) void terminer(action.noteId,true);}}><Check size={18}/></button>}
                {(action.decisionKey || action.noteId) && <button disabled={saving} type="button" onClick={() => {setPending(action); dialog.current?.showModal();}}
                  aria-label={"Annuler l’échéance · " + action.label + " · " + action.detail}
                  title="Annuler cette échéance" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-800">
                  <X size={19} aria-hidden="true"/>
                </button>}
                </>)}
              </li>
            ))}
          </ul>
          {visibles.length > 3 && <button type="button" className="min-h-11 text-sm font-bold text-emerald-800" onClick={() => setExpanded(!expanded)}>{expanded ? "Réduire" : "Voir les " + visibles.length + " échéances"}</button>}
        </>
      ) : <p className="text-sm text-slate-700">{decisions && vaccinsARevoir ? <Link href={vaccinsHref} className="underline underline-offset-2">Planning vaccinal à vérifier</Link> : decisions ? "Rien à faire pour le moment" : "Chargement…"}</p>}
      <dialog ref={dialog} aria-labelledby="titre-annulation" className="m-auto w-[min(90vw,24rem)] rounded-2xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/40">
        <h3 id="titre-annulation" className="text-lg font-bold">Annuler cette échéance ?</h3>
        <p className="mt-3 font-semibold">{pending?.label}</p>
        <p className="text-sm">{pending?.detail}</p>
        <p className="my-4 text-sm text-slate-600">{pending?.noteId ? "Le rappel sera retiré de la fiche et du calendrier. Les poids enregistrés seront conservés." : "Elle disparaîtra du résumé et du tableau vaccinal sur ce navigateur. Les soins enregistrés seront conservés."}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="min-h-11 rounded-xl bg-slate-100 px-3 text-sm font-bold" onClick={()=>dialog.current?.close()}>Garder</button>
          <button type="button" className="min-h-11 rounded-xl bg-red-700 px-3 text-sm font-bold text-white" onClick={()=>pending && annuler(pending)}>Oui, annuler</button>
        </div>
      </dialog>
      {message && <p role="status" className="mt-1 text-xs text-slate-700">{message}</p>}
    </div>
  );
}
