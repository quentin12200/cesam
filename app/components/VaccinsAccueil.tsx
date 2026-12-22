"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Settings2, Syringe, X } from "lucide-react";
import { lireDecisionsVaccinales } from "@/lib/vaccine-agenda-decisions";
import { resumerVaccinsAccueil, type ActionVaccinAccueil, type LigneVaccinAccueil } from "@/lib/vaccine-home-summary";

const stockage = "cesam.accueil.vaccins.masques.v1";
const stockageNoms = "cesam.accueil.vaccins.noms-courts.v1";
const longueurNomCourt = 20;

function nomCourtParDefaut(nom: string): string {
  if (/^hepizovac\b/i.test(nom)) return "MHE";
  if (/^rotavec\b/i.test(nom)) return "Rotavec";
  if (/^bovilis\s+bovigrip\b/i.test(nom)) return "Bovigrip";
  if (/^bultavo\s+3\b/i.test(nom)) return "Bultavo 3";
  if (/^bovilis\s+cryptium\b/i.test(nom)) return "Cryptium";
  return nom;
}

function delai(jours: number): string {
  if (jours === 0) return "aujourd’hui";
  if (jours === 1) return "demain";
  return `dans ${jours} jours`;
}

function urgence(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE") return 0;
  if (l.type === "RAPPEL_RETARD") return 1;
  if (l.type === "RAPPEL" && l.jours <= 3) return 2;
  if (l.type === "RAPPEL") return 3;
  return 4;
}

function etiquette(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE") return "Fin de fenêtre d’ici 3 jours";
  if (l.type === "RAPPEL_RETARD") return "Rappel en retard";
  if (l.type === "RAPPEL") return `Rappel ${delai(l.jours)}`;
  return l.nombre === 1 ? "Prêt à vacciner" : "Prêts à vacciner";
}

function nombreDetail(l: LigneVaccinAccueil) {
  return l.type === "FIN_PROCHE" ? l.proches : l.nombre;
}

const styles = [
  "border-[#efb8a2] bg-[#fff3eb] text-[#913c21]",
  "border-[#edc4a4] bg-[#fff5e9] text-[#884a26]",
  "border-[#e8d39e] bg-[#fff9e9] text-[#835d1c]",
  "border-[#c9d8e6] bg-[#f0f6fb] text-[#315d7b]",
  "border-[#c9dfce] bg-[#eff7ef] text-[#275a43]",
];

export default function VaccinsAccueil({ actions, aujourdHui, lireDecisions }: {
  actions: ActionVaccinAccueil[];
  aujourdHui: string;
  lireDecisions: boolean;
}) {
  const [decisions, setDecisions] = useState<Record<string, string> | null>(null);
  const [masques, setMasques] = useState<string[]>([]);
  const [nomsCourts, setNomsCourts] = useState<Record<string, string>>({});
  const [personnaliser, setPersonnaliser] = useState(false);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [charge, setCharge] = useState(false);
  const detailsId = useId();
  const detailsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const sauvegarde: unknown = JSON.parse(localStorage.getItem(stockage) ?? "[]");
      if (Array.isArray(sauvegarde)) setMasques(sauvegarde.filter((v): v is string => typeof v === "string"));
    } catch {
      // Un stockage indisponible laisse les vaccins visibles.
    }
    try {
      const sauvegarde: unknown = JSON.parse(localStorage.getItem(stockageNoms) ?? "{}");
      if (sauvegarde && typeof sauvegarde === "object" && !Array.isArray(sauvegarde)) {
        const noms = Object.entries(sauvegarde)
          .filter((entree): entree is [string, string] => typeof entree[1] === "string")
          .map(([nom, court]) => [nom, court.slice(0, longueurNomCourt)]);
        setNomsCourts(Object.fromEntries(noms));
      }
    } catch {
      // Les noms courts par défaut restent disponibles.
    }
    setCharge(true);
  }, []);
  useEffect(() => {
    if (ouvert) detailsRef.current?.scrollIntoView({ block: "nearest" });
  }, [ouvert]);
  useEffect(() => {
    if (!lireDecisions) return;
    function actualiser() {
      try { setDecisions(lireDecisionsVaccinales()); }
      catch { setDecisions({}); }
    }
    actualiser();
    window.addEventListener("focus", actualiser);
    window.addEventListener("storage", actualiser);
    window.addEventListener("pageshow", actualiser);
    return () => {
      window.removeEventListener("focus", actualiser);
      window.removeEventListener("storage", actualiser);
      window.removeEventListener("pageshow", actualiser);
    };
  }, [lireDecisions]);

  function changer(nom: string) {
    const suivant = masques.includes(nom) ? masques.filter((v) => v !== nom) : [...masques, nom];
    setMasques(suivant);
    try { localStorage.setItem(stockage, JSON.stringify(suivant)); } catch {}
    if (ouvert === nom) setOuvert(null);
  }
  function toutAfficher() {
    setMasques([]);
    try { localStorage.removeItem(stockage); } catch {}
  }

  function modifierNom(nom: string, valeur: string) {
    const suivants = { ...nomsCourts };
    if (valeur) suivants[nom] = valeur;
    else delete suivants[nom];
    setNomsCourts(suivants);
    try { localStorage.setItem(stockageNoms, JSON.stringify(suivants)); } catch {}
  }

  if (!charge || (lireDecisions && !decisions)) return null;
  const lignes = resumerVaccinsAccueil(actions, aujourdHui, decisions ?? {});
  if (!lignes.length) return null;
  const groupes = new Map<string, LigneVaccinAccueil[]>();
  for (const ligne of lignes) {
    const groupe = groupes.get(ligne.vaccin) ?? [];
    groupe.push(ligne);
    groupes.set(ligne.vaccin, groupe);
  }
  const vaccins = Array.from(groupes, ([nom, details]) => ({
    nom,
    court: nomsCourts[nom]?.trim() || nomCourtParDefaut(nom),
    details: details.sort((a, b) => urgence(a) - urgence(b) || a.jours - b.jours),
  })).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const visibles = vaccins.filter(({ nom }) => !masques.includes(nom));
  const caches = vaccins.length - visibles.length;
  const selection = visibles.find(({ nom }) => nom === ouvert);

  return (
    <section aria-label="Vaccins à faire" className="px-3 pb-3 sm:px-4">
      <div className="flex min-h-12 items-center justify-between gap-2 text-[#193e33]">
        <h3 className="flex items-center gap-2 text-sm font-bold"><Syringe size={17} aria-hidden="true" /> Vaccins à faire</h3>
        <button type="button" onClick={() => setPersonnaliser(!personnaliser)} aria-expanded={personnaliser} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold hover:bg-[#eff3ef]">
          <Settings2 size={17} aria-hidden="true" /> Choisir{caches > 0 ? ` (${caches} masqué${caches > 1 ? "s" : ""})` : ""}
        </button>
      </div>
      {personnaliser && (
        <div className="mb-3 rounded-2xl border border-[#d6e2d9] bg-[#f8faf7] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#193e33]">Afficher sur mon accueil</p>
            <button aria-label="Fermer la sélection" type="button" onClick={() => setPersonnaliser(false)} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[#eff3ef]"><X size={18} aria-hidden="true" /></button>
          </div>
          <div className="divide-y divide-[#e3ebe3]">
            {vaccins.map(({ nom }) => {
              const actif = !masques.includes(nom);
              return (
                <div key={nom} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,11rem)] sm:items-center sm:gap-3">
                  <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#193e33]">
                    <input type="checkbox" checked={actif} onChange={() => changer(nom)} className="size-4 shrink-0 accent-[#275a43]" />
                    <span className="min-w-0 break-words">{nom}</span>
                  </label>
                  <label className="flex min-w-0 items-center gap-2 text-xs text-[#52665a]">
                    <span className="shrink-0">Nom court</span>
                    <input
                      type="text"
                      aria-label={`Nom court pour ${nom}`}
                      value={nomsCourts[nom] ?? ""}
                      maxLength={longueurNomCourt}
                      placeholder={nomCourtParDefaut(nom)}
                      onChange={(event) => modifierNom(nom, event.target.value)}
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#d2dcd4] bg-white px-2 text-sm text-[#193e33]"
                    />
                  </label>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-[#52665a]">Tes choix et noms courts sont mémorisés sur cet appareil.</p>
          <button type="button" onClick={toutAfficher} className="min-h-11 text-xs font-semibold text-[#275a43] underline">Tout afficher</button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-x-2 gap-y-3 pt-2 sm:grid-cols-3">
        {visibles.map(({ nom, court, details }) => {
          const prioritaire = details[0];
          const niveau = urgence(prioritaire);
          const active = ouvert === nom;
          const quantite = `${prioritaire.nombre} ${prioritaire.nombre === 1 ? "animal" : "animaux"}`;
          const statut = prioritaire.type === "FIN_PROCHE"
            ? `${prioritaire.proches} en fin de fenêtre d’ici 3 jours · première limite ${delai(prioritaire.jours)}`
            : etiquette(prioritaire);
          return (
            <button
              type="button"
              key={nom}
              title={nom}
              aria-label={`${nom} · ${quantite} · ${statut}`}
              aria-expanded={active}
              aria-controls={active ? detailsId : undefined}
              onClick={() => setOuvert(active ? null : nom)}
              className={`relative flex min-h-24 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#dce4d5] bg-[#edf1e8] px-2 pb-2.5 pt-4 text-center text-[#193e33] transition hover:bg-[#e3ebdb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${active ? "ring-2 ring-[#275a43]" : ""}`}
            >
              <span className="absolute -right-0.5 -top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#275a43] px-1.5 text-xs font-bold tabular-nums text-white ring-2 ring-white">
                {prioritaire.nombre}
              </span>
              <span className="line-clamp-2 max-w-full break-words text-sm font-bold leading-tight">{court}</span>
              <span className={`text-[11px] font-semibold leading-tight ${niveau <= 1 ? "rounded-md bg-[#ffebca] px-1.5 py-0.5 text-[#743a12]" : "text-[#49645a]"}`}>
                {prioritaire.type === "FIN_PROCHE" ? `${prioritaire.proches} à échéance · 1re fin ${delai(prioritaire.jours)}` : statut}
              </span>
            </button>
          );
        })}
      </div>
      {visibles.length === 0 && <p className="p-3 text-center text-xs text-[#52665a]">Aucun vaccin sélectionné. Choisis ceux que tu souhaites suivre ici.</p>}
      {selection && <div id={detailsId} ref={detailsRef} className="mt-3 rounded-2xl border border-[#d6e2d9] bg-white p-3 text-[#193e33]">
        <div className="mb-2 flex items-center justify-between gap-2"><h4 className="text-sm font-bold">{selection.nom}</h4><button type="button" aria-label="Fermer les échéances" onClick={() => setOuvert(null)} className="p-2"><X size={16}/></button></div>
        <div className="flex flex-wrap gap-2">
          {selection.details.map((l) => <div key={l.cle} className={`flex-1 rounded-xl border p-2 text-xs ${styles[urgence(l)]}`}><b className="block text-lg tabular-nums">{nombreDetail(l)} <span className="text-xs font-medium">{nombreDetail(l) === 1 ? "animal" : "animaux"}</span></b>{etiquette(l)}{l.type === "FIN_PROCHE" && <span className="block">{l.nombre} prêts au total · 1re limite {delai(l.jours)}</span>}</div>)}
        </div>
      </div>}
      <Link href="/sanitaire/vaccins" className="mt-2 flex min-h-10 items-center justify-end gap-1 text-xs font-semibold text-[#275a43] hover:underline">Tableau vaccinal <ChevronRight size={15} aria-hidden="true" /></Link>
    </section>
  );
}
