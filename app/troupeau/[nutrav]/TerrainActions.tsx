"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { echeanceTerrainVisible, lireDecisionsVaccinalesTerrain, terrainVaccinDecisionsStorageKey } from "@/lib/terrain-vaccine-decisions";

type ActionTerrain = { key: string; label: string; detail: string; priority: number; href: string; saisieHref: string | null; decisionKey: string | null };

export default function TerrainActions({ actions, vaccinsARevoir, vaccinsHref, reproHref, traitementHref }: {
  actions: ActionTerrain[]; vaccinsARevoir: boolean; vaccinsHref: string; reproHref: string; traitementHref: string | null;
}) {
  const [decisions, setDecisions] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    const refresh = () => setDecisions(lireDecisionsVaccinalesTerrain());
    const onStorage = (event: StorageEvent) => { if (event.key === terrainVaccinDecisionsStorageKey || event.key === null) refresh(); };
    refresh();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  // Pas d'alerte vaccinale affichée avant d'avoir lu les annulations de cet appareil.
  const visibles = actions.filter((action) => !action.decisionKey || (decisions && echeanceTerrainVisible(decisions, action.decisionKey)));

  return (
    <div id="actions-essentielles" className="min-w-0 scroll-mt-24 rounded-xl bg-slate-50 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h4 className="text-sm font-bold text-slate-900">À faire</h4>
        {traitementHref && <Link href={traitementHref} className="inline-flex min-h-11 items-center text-xs font-semibold text-green-800 hover:underline">+ Traitement</Link>}
      </div>
      {visibles.length ? (
        <>
          <ul className="divide-y divide-slate-200">
            {visibles.slice(0, 3).map((action) => (
              <li key={action.key}>
                <Link
                  href={action.saisieHref ?? action.href}
                  aria-label={action.saisieHref ? "Ouvrir la saisie · " + action.label : undefined}
                  title={action.saisieHref ? "Ouvrir le formulaire prérempli" : undefined}
                  className="flex min-h-11 items-center justify-between gap-2 py-1.5 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-green-800 underline underline-offset-2">{action.label}</span>
                    <span className={action.priority === 0 ? "block font-semibold text-red-800" : "block text-slate-700"}>{action.detail}</span>
                  </span>
                  {action.saisieHref && <span className="shrink-0 rounded bg-green-100 px-1.5 py-0.5 text-xs font-semibold text-green-900">Saisir</span>}
                </Link>
              </li>
            ))}
          </ul>
          {visibles.slice(3).some((action) => action.decisionKey) && <Link href={vaccinsHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-800 underline underline-offset-2">Voir le planning vaccinal</Link>}
          {visibles.slice(3).some((action) => !action.decisionKey) && <Link href={reproHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-800 underline underline-offset-2">Voir l’écho à faire</Link>}
        </>
      ) : <p className="text-sm text-slate-700">{decisions && vaccinsARevoir ? <Link href={vaccinsHref} className="underline underline-offset-2">Planning vaccinal à vérifier</Link> : "-"}</p>}
    </div>
  );
}

