"use client";

import { useState } from "react";
import { Settings, X, UserRound, Mic, Loader2, FlaskConical, Wrench } from "lucide-react";
import Link from "next/link";
import { useUserPreferences, type CesamProfile } from "@/components/UserPreferencesProvider";
import IdentificationSettings from "@/components/IdentificationSettings";
import PreconisationReferentielsSettings from "@/components/PreconisationReferentielsSettings";
import ModalLayer from "@/components/ModalLayer";

const PROFILES: CesamProfile[] = ["Céline", "Samuel"];

interface NoteHisto {
  id: string;
  texte: string;
  traitee: boolean;
  createdAt: string;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

export default function GlobalSettingsButton({variant="icon"}:{variant?:"icon"|"page"}={}) {
  const { profile, setProfile, ready } = useUserPreferences();
  const [open, setOpen] = useState(false);
  const [histoOpen, setHistoOpen] = useState(false);
  const [notes, setNotes] = useState<NoteHisto[] | null>(null);
  const [loadingHisto, setLoadingHisto] = useState(false);
  const [histoError, setHistoError] = useState("");

  async function ouvrirHistorique() {
    const prochainEtat = !histoOpen;
    setHistoOpen(prochainEtat);
    if (prochainEtat && notes === null && !loadingHisto) {
      setLoadingHisto(true);
      setHistoError("");
      try {
        const res = await fetch("/api/notes-terrain?historique=1");
        if (!res.ok) throw new Error();
        setNotes(await res.json());
      } catch {
        setHistoError("Impossible de charger l'historique");
      } finally {
        setLoadingHisto(false);
      }
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={variant==="page"?"Réglages avancés et historique des notes":"Paramètres"}
        title={variant==="page"?"Réglages avancés et historique des notes":"Paramètres"}
        className={variant==="page"?"flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left text-sm font-bold text-slate-800 shadow-sm":"inline-flex h-11 w-11 shrink-0 items-center justify-center text-green-100 transition-colors hover:text-white"}
      >
        <Settings size={19} />{variant==="page"&&<span>Réglages avancés et historique des notes</span>}
      </button>

      {open && (
        <ModalLayer labelledBy="settings-title" onDismiss={() => setOpen(false)} className="items-end justify-center p-3 backdrop:bg-black/45 sm:items-center">
          <section
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 text-gray-900 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="settings-title" className="text-lg font-bold">Paramètres CESAM</h2>
                <p className="text-xs text-gray-500">Réglages généraux et personnalisation</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer les paramètres" className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={19} />
              </button>
            </div>

            <div className="mt-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-gray-800">
                <UserRound size={17} />
                Profil utilisé sur cet appareil
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Chaque profil conserve ses propres mises en page.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {PROFILES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    disabled={!ready}
                    onClick={() => setProfile(item)}
                    className={`min-h-12 rounded-xl border px-3 text-sm font-bold ${
                      profile === item
                        ? "border-green-700 bg-green-50 text-green-800"
                        : "border-gray-200 bg-white text-gray-600"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 border-t border-gray-100 pt-4">
              <h3 className="mb-2 text-sm font-bold text-gray-800">Notifications</h3>
              <Link href="/config/notifications" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-semibold text-gray-700 hover:border-green-300 hover:bg-green-50">
                <span><span className="block font-bold">Notifications sur cet appareil</span><span className="block text-xs font-normal text-gray-500">Activation et choix des alertes reçues</span></span><span aria-hidden="true">›</span>
              </Link>
            </div>

            <Link href="/config/coulisses" prefetch={false} onClick={() => setOpen(false)} className="mt-5 flex min-h-12 min-w-0 items-center gap-3 rounded-xl border-2 border-amber-200 bg-amber-50 p-3 text-slate-900 focus-visible:ring-2 focus-visible:ring-green-700">
              <Wrench size={24} className="shrink-0 text-amber-800" aria-hidden="true" />
              <span className="min-w-0 flex-1"><span className="block break-words text-sm font-black">Les Coulisses</span><span className="block break-words text-sm font-normal text-slate-700">Diagnostics et corrections manuelles des données réelles</span></span>
              <span className="shrink-0" aria-hidden="true">›</span>
            </Link>
            <Link href="/lab" prefetch={false} onClick={() => setOpen(false)} className="mt-3 flex min-h-16 min-w-0 items-center gap-3 rounded-xl border-2 border-green-200 bg-green-50 p-3 text-green-900 focus-visible:ring-2 focus-visible:ring-green-700">
              <FlaskConical size={24} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1"><span className="block break-words text-sm font-black">CESAM LAB · Tester la nouvelle interface</span><span className="block break-words text-sm">Prototypes sur données fictives ; environnement complet à venir</span></span>
              <span className="shrink-0" aria-hidden="true">›</span>
            </Link>
            <IdentificationSettings />
            <div className="mt-5 border-t border-gray-100 pt-4">
              <h3 className="text-sm font-bold text-gray-800">Reproduction</h3>
              <Link href="/config/reproduction" onClick={() => setOpen(false)} className="mt-2 flex min-h-12 items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-semibold text-gray-700 hover:border-green-300 hover:bg-green-50">
                <span><span className="block font-bold">Règles du cycle</span><span className="block text-xs font-normal text-gray-500">Durées, alertes, fenêtres et événements</span></span><span aria-hidden="true">›</span>
              </Link>
            </div>
            <PreconisationReferentielsSettings />

            <div className="mt-5">
              <button
                type="button"
                onClick={ouvrirHistorique}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-gray-800">
                  <Mic size={17} />
                  Historique des notes vocales
                </span>
                <span className="text-sm font-bold text-gray-400 transition-transform" style={{ transform: histoOpen ? "rotate(180deg)" : "none" }}>⌄</span>
              </button>
              {histoOpen && (
                <div className="mt-3">
                  {loadingHisto && (
                    <p className="flex items-center gap-2 text-xs text-gray-500">
                      <Loader2 size={14} className="animate-spin" /> Chargement…
                    </p>
                  )}
                  {histoError && <p className="text-xs text-red-600">{histoError}</p>}
                  {!loadingHisto && !histoError && notes && notes.length === 0 && (
                    <p className="text-xs text-gray-500">Aucune note vocale enregistrée.</p>
                  )}
                  {!loadingHisto && notes && notes.length > 0 && (
                    <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {notes.map((n) => (
                        <li key={n.id} className="rounded-lg border border-gray-200 bg-gray-50 p-2.5">
                          <p className="text-sm text-gray-800 leading-snug">« {n.texte} »</p>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-gray-400">{formatDate(n.createdAt)}</span>
                            <span className={`rounded-full px-2 py-0.5 font-semibold ${n.traitee ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
                              {n.traitee ? "Traitée" : "À traiter"}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
              Sur ordinateur, utilisez « Modifier la mise en page » pour changer l’ordre ou masquer des sections. La disposition enregistrée est ensuite appliquée automatiquement sur le téléphone du même profil.
            </div>
          </section>
        </ModalLayer>
      )}
    </>
  );
}
