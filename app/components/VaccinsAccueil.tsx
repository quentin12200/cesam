"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Settings2, Syringe, TriangleAlert, X } from "lucide-react";
import { lireDecisionsVaccinales } from "@/lib/vaccine-agenda-decisions";
import { resumerVaccinsAccueil, type ActionVaccinAccueil, type LigneVaccinAccueil } from "@/lib/vaccine-home-summary";

const stockage = "cesam.accueil.vaccins.masques.v1";

function delai(jours: number): string {
  if (jours === 0) return "aujourd’hui";
  if (jours === 1) return "demain";
  return `dans ${jours} j`;
}

function urgence(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE") return 0;
  if (l.type === "RAPPEL_RETARD") return 1;
  if (l.type === "RAPPEL" && l.jours <= 3) return 2;
  if (l.type === "RAPPEL") return 3;
  return 4;
}

function etiquette(l: LigneVaccinAccueil) {
  if (l.type === "FIN_PROCHE") return "Fin de fenêtre d’ici 3 j";
  if (l.type === "RAPPEL_RETARD") return "Rappel en retard";
  if (l.type === "RAPPEL") return `Rappel ${delai(l.jours)}`;
  return l.nombre === 1 ? "Prêt à vacciner" : "Prêts à vacciner";
}

function nombre(l: LigneVaccinAccueil) {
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
  const [personnaliser, setPersonnaliser] = useState(false);
  const [ouvert, setOuvert] = useState<string | null>(null);
  useEffect(() => {
    try {
      const sauvegarde: unknown = JSON.parse(localStorage.getItem(stockage) ?? "[]");
      if (Array.isArray(sauvegarde)) setMasques(sauvegarde.filter((v): v is string => typeof v === "string"));
    } catch { /* affichage par défaut */ }
  }, []);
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

  if (lireDecisions && !decisions) return null;
  const lignes = resumerVaccinsAccueil(actions, aujourdHui, decisions ?? {});
  if (!lignes.length) return null;
  const groupes = new Map<string, LigneVaccinAccueil[]>();
  for (const ligne of lignes) {
    const groupe = groupes.get(ligne.vaccin) ?? [];
    groupe.push(ligne);
    groupes.set(ligne.vaccin, groupe);
  }
  const vaccins = Array.from(groupes, ([nom, details]) => ({
    nom, details: details.sort((a,b) => urgence(a) - urgence(b) || a.jours - b.jours),
  })).sort((a,b) => urgence(a.details[0]) - urgence(b.details[0]) || a.details[0].jours - b.details[0].jours || a.nom.localeCompare(b.nom, "fr"));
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
      {personnaliser && <div className="mb-3 rounded-2xl border border-[#d6e2d9] bg-[#f8faf7] p-3">
        <div className="mb-2 flex items-center justify-between"><p className="text-sm font-bold text-[#193e33]">Afficher sur mon accueil</p><button aria-label="Fermer la sélection" type="button" onClick={() => setPersonnaliser(false)} className="p-2"><X size={18}/></button></div>
        <div className="flex flex-wrap gap-2">
          {vaccins.map(({ nom }) => {
            const actif = !masques.includes(nom);
            return <button type="button" key={nom} aria-pressed={actif} onClick={() => changer(nom)} className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${actif ? "border-[#356b52] bg-[#356b52] text-white" : "border-[#d2dcd4] bg-white text-[#52665a]"}`}>{actif ? "✓ " : "+ "}{nom}</button>;
          })}
        </div>
        <p className="mt-2 text-xs text-[#52665a]">Masquer ne modifie ni n’annule les échéances. Choix mémorisé sur cet appareil.</p>
        <button type="button" onClick={toutAfficher} className="mt-2 text-xs font-semibold underline text-[#275a43]">Tout afficher</button>
      </div>}
      <div className="grid grid-cols-2 items-start gap-2 sm:grid-cols-3">
        {visibles.map(({ nom, details }) => {
          const prioritaire = details[0];
          const niveau = urgence(prioritaire);
          const critique = niveau <= 1;
          const active = ouvert === nom;
          return (
            <button type="button" key={nom} aria-expanded={active} onClick={() => setOuvert(active ? null : nom)}
              className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-[1.65rem] border px-2 py-3 text-center transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${styles[niveau]} ${critique ? "min-h-[122px]" : "min-h-[104px]"} ${active ? "ring-2 ring-current ring-offset-2" : ""}`}>
              <span className="w-full break-words text-xs font-bold leading-tight">{nom}</span>
              <span className={`flex items-center gap-1.5 font-black leading-none tabular-nums ${critique ? "text-3xl" : niveau === 2 ? "text-2xl" : "text-xl"}`}>{critique && <TriangleAlert size={16} aria-hidden="true"/>}{nombre(prioritaire)}</span>
              <span className="text-[11px] font-semibold leading-tight">{etiquette(prioritaire)}</span>
              {prioritaire.type === "FIN_PROCHE" && <span className="text-[10px] leading-tight">{prioritaire.nombre} prêts au total · 1re limite {delai(prioritaire.jours)}</span>}
              {details.length > 1 && <span className="text-[10px] opacity-80">+ {details.length - 1} échéance{details.length > 2 ? "s" : ""}</span>}
            </button>
          );
        })}
      </div>
      {visibles.length === 0 && <p className="p-3 text-center text-xs text-[#52665a]">Aucun vaccin sélectionné. Choisis ceux que tu souhaites suivre ici.</p>}
      {selection && <div className="mt-3 rounded-2xl border border-[#d6e2d9] bg-white p-3 text-[#193e33]">
        <div className="mb-2 flex items-center justify-between gap-2"><h4 className="text-sm font-bold">{selection.nom}</h4><button type="button" aria-label="Fermer les échéances" onClick={() => setOuvert(null)} className="p-2"><X size={16}/></button></div>
        <div className="flex flex-wrap gap-2">
          {selection.details.map((l) => <div key={l.cle} className={`flex-1 rounded-xl border p-2 text-xs ${styles[urgence(l)]}`}><b className="block text-lg tabular-nums">{nombre(l)} <span className="text-xs font-medium">{nombre(l) === 1 ? "animal" : "animaux"}</span></b>{etiquette(l)}{l.type === "FIN_PROCHE" && <span className="block">{l.nombre} prêts au total · 1re limite {delai(l.jours)}</span>}</div>)}
        </div>
      </div>}
      <Link href="/sanitaire/vaccins" className="mt-2 flex min-h-10 items-center justify-end gap-1 text-xs font-semibold text-[#275a43] hover:underline">Tableau vaccinal <ChevronRight size={15} aria-hidden="true" /></Link>
    </section>
  );
}
