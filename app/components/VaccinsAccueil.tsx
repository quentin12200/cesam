"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Syringe, TriangleAlert } from "lucide-react";
import { lireDecisionsVaccinales } from "@/lib/vaccine-agenda-decisions";
import { resumerVaccinsAccueil, type ActionVaccinAccueil, type LigneVaccinAccueil } from "@/lib/vaccine-home-summary";

function delai(jours: number): string {
  if (jours === 0) return "aujourd’hui";
  if (jours === 1) return "demain";
  return `dans ${jours} jours`;
}

function LigneVaccin({ ligne }: { ligne: LigneVaccinAccueil }) {
  const alerte = ligne.type === "FIN_PROCHE" || ligne.type === "RAPPEL_RETARD";
  const animal = ligne.nombre === 1 ? "animal" : "animaux";
  let libelle = ligne.nombre === 1 ? "Prêt à vacciner" : "Prêts à vacciner";
  if (ligne.type === "RAPPEL_RETARD") libelle = "Rappel en retard";
  if (ligne.type === "RAPPEL") libelle = `Rappel à faire ${delai(ligne.jours)}`;

  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${alerte ? "bg-[#fff0dc] text-[#743a12]" : "bg-[#f5f6f1] text-[#193e33]"}`}>
      <div className="min-w-0">
        <p className="break-words font-semibold">{ligne.vaccin}</p>
        <p className="flex items-center gap-1 text-xs">
          {ligne.type === "RAPPEL_RETARD" && <TriangleAlert size={14} className="shrink-0" aria-hidden="true" />}
          {libelle}
        </p>
        {ligne.proches > 0 && (
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold">
            <TriangleAlert size={14} className="shrink-0" aria-hidden="true" />
            Dont {ligne.proches} en fin de fenêtre · première limite {delai(ligne.jours)}
          </p>
        )}
      </div>
      <span className="whitespace-nowrap text-xs">
        <b className="text-sm tabular-nums">{ligne.nombre}</b> {animal}
      </span>
    </li>
  );
}

export default function VaccinsAccueil({ actions, aujourdHui, lireDecisions }: {
  actions: ActionVaccinAccueil[];
  aujourdHui: string;
  lireDecisions: boolean;
}) {
  const [decisions, setDecisions] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!lireDecisions) return;
    function actualiser() {
      try {
        setDecisions(lireDecisionsVaccinales());
      } catch {
        setDecisions({});
      }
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

  if (lireDecisions && !decisions) return null;
  const lignes = resumerVaccinsAccueil(actions, aujourdHui, decisions ?? {});
  if (!lignes.length) return null;
  const apercu = lignes.slice(0, 5);
  const suite = lignes.slice(5);

  return (
    <section aria-label="Vaccins à faire" className="px-3 pb-2 sm:px-4">
      <Link href="/sanitaire/vaccins" className="flex min-h-12 items-center justify-between gap-2 text-sm font-semibold text-[#193e33] hover:underline">
        <span className="flex items-center gap-2"><Syringe size={17} aria-hidden="true" /> Vaccins à faire</span>
        <span className="flex shrink-0 items-center gap-1 text-xs">Tableau vaccinal <ChevronRight size={15} aria-hidden="true" /></span>
      </Link>
      <ul className="space-y-1">
        {apercu.map((ligne) => <LigneVaccin key={ligne.cle} ligne={ligne} />)}
      </ul>
      {suite.length > 0 && (
        <details className="mt-1 text-sm text-[#193e33]">
          <summary className="cursor-pointer rounded-lg px-2 py-2 font-semibold hover:bg-[#f5f6f1]">Autres échéances ({suite.length})</summary>
          <ul className="space-y-1">
            {suite.map((ligne) => <LigneVaccin key={ligne.cle} ligne={ligne} />)}
          </ul>
        </details>
      )}
    </section>
  );
}
