"use client";

import { useEffect, useRef, useState, useTransition, type ComponentType } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Baby, CalendarDays, HeartPulse, Hourglass, Stethoscope, X } from "lucide-react";
import {
  resetTroupeauSearchParams,
  updateTroupeauSearchParams,
  type TroupeauFilterParams,
} from "@/lib/troupeau-filters";
import type { FacettesTroupeau, FacetteRepro } from "@/lib/troupeau-visuel";

type Icon = ComponentType<{ size?: number; className?: string }>;

// Tuiles de suivi : même code couleur que les badges de reproduction du tableau.
const TUILES_REPRO: { valeur: FacetteRepro; label: string; icon: Icon; bulle: string }[] = [
  { valeur: "IMMINENTE", label: "Vêlage proche", icon: Hourglass, bulle: "bg-orange-100 text-orange-800" },
  { valeur: "PLEINE", label: "Gestantes", icon: CalendarDays, bulle: "bg-emerald-100 text-emerald-800" },
  { valeur: "A_ECO", label: "À écho", icon: Stethoscope, bulle: "bg-amber-100 text-amber-800" },
  { valeur: "VIDE", label: "Vides", icon: X, bulle: "bg-rose-100 text-rose-800" },
];

/** Nombre qui défile jusqu'à sa nouvelle valeur (coupé si l'appareil demande moins d'animations). */
function Compteur({ valeur }: { valeur: number }) {
  const [affiche, setAffiche] = useState(valeur);
  const precedent = useRef(valeur);

  useEffect(() => {
    const depart = precedent.current;
    precedent.current = valeur;
    if (depart === valeur || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAffiche(valeur);
      return;
    }
    const debut = performance.now();
    let frame = 0;
    const pas = (maintenant: number) => {
      const t = Math.min(1, (maintenant - debut) / 450);
      const doux = 1 - Math.pow(1 - t, 3);
      setAffiche(Math.round(depart + (valeur - depart) * doux));
      if (t < 1) frame = requestAnimationFrame(pas);
    };
    frame = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(frame);
  }, [valeur]);

  return <>{affiche}</>;
}

export default function TroupeauResume({
  total,
  facettes,
  filtres,
}: {
  total: number;
  facettes: FacettesTroupeau;
  filtres: TroupeauFilterParams;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [enCours, startTransition] = useTransition();
  const [cible, setCible] = useState<string | null>(null);
  const filtre = Boolean(filtres.sexe || filtres.categorie || filtres.repro || filtres.sanitaire || filtres.sevrage || filtres.groupe || filtres.tarie || filtres.q);

  function aller(next: URLSearchParams, id: string) {
    setCible(id);
    const query = next.toString();
    startTransition(() => router.push(`/troupeau${query ? `?${query}` : ""}`, { scroll: false }));
  }

  function basculer(key: keyof TroupeauFilterParams, value: string) {
    const actif = filtres[key] === value;
    aller(updateTroupeauSearchParams(new URLSearchParams(searchParams.toString()), key, actif ? undefined : value), `${key}:${value}`);
  }

  function toutAfficher() {
    const next = resetTroupeauSearchParams(new URLSearchParams(searchParams.toString()));
    next.delete("q");
    aller(next, "reset");
  }

  const familles = facettes.familles.filter((famille) => famille.total > 0);
  const totalComposition = familles.reduce((somme, famille) => somme + famille.total, 0);
  const categories = facettes.categories.filter((item) => item.total > 0 || filtres.categorie === item.categorie);
  const suivi: { key: keyof TroupeauFilterParams; valeur: string; label: string; icon: Icon; bulle: string; total: number }[] = [
    ...TUILES_REPRO.map((tuile) => ({ key: "repro" as const, ...tuile, total: facettes.repro[tuile.valeur] })),
    { key: "sanitaire", valeur: "PROBLEME", label: "Soins en cours", icon: HeartPulse, bulle: "bg-blue-100 text-blue-800", total: facettes.sante },
    { key: "sevrage", valeur: "NON_SEVRE", label: "Non sevrés", icon: Baby, bulle: "bg-sky-100 text-sky-800", total: facettes.nonSevres },
  ];

  return (
    <section
      aria-label="Résumé du troupeau"
      aria-busy={enCours}
      className="print:hidden space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {filtre ? "Dans cette vue" : "Le troupeau aujourd’hui"}
          </p>
          <p className="text-3xl font-black tabular-nums text-gray-900">
            <Compteur valeur={total} />
            <span className="ml-1.5 text-base font-semibold text-gray-500">{total > 1 ? "animaux" : "animal"}</span>
          </p>
        </div>
        {filtre && (
          <button
            type="button"
            onClick={toutAfficher}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <X size={16} /> Tout afficher
          </button>
        )}
      </div>

      {totalComposition > 0 && (
        <div className="space-y-2">
          <div
            role="img"
            aria-label={`Composition : ${familles.map((famille) => `${famille.total} ${famille.label.toLowerCase()}`).join(", ")}`}
            className="flex h-3 w-full gap-0.5"
          >
            {familles.map((famille) => (
              <div
                key={famille.id}
                title={`${famille.label} : ${famille.total} (${Math.round((famille.total / totalComposition) * 100)} %)`}
                className="h-full min-w-1.5 rounded-sm transition-[flex-grow] duration-500 ease-out first:rounded-l-full last:rounded-r-full motion-reduce:transition-none"
                style={{ flexGrow: famille.total, flexBasis: 0, backgroundColor: famille.couleur }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600" aria-label="Légende de la composition">
            {familles.map((famille) => (
              <li key={famille.id} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: famille.couleur }} />
                {famille.label}
                <span className="font-semibold tabular-nums text-gray-900">{famille.total}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {categories.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-gray-500">Filtrer par catégorie</p>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
            {categories.map((item) => {
              const actif = filtres.categorie === item.categorie;
              const attente = enCours && cible === `categorie:${item.categorie}`;
              return (
                <button
                  key={item.categorie}
                  type="button"
                  aria-pressed={actif}
                  disabled={!actif && item.total === 0}
                  onClick={() => basculer("categorie", item.categorie)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition active:scale-95 disabled:opacity-40 ${
                    actif ? "border-green-700 bg-green-700 text-white shadow-sm" : "border-gray-200 bg-white text-gray-700 hover:border-green-600 hover:bg-green-50"
                  } ${attente ? "animate-pulse" : ""}`}
                >
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ backgroundColor: item.couleur }} />
                  {item.label}
                  <span className={`tabular-nums font-bold ${actif ? "text-white" : "text-gray-900"}`}>{item.total}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {suivi.map((tuile) => {
          const actif = filtres[tuile.key] === tuile.valeur;
          const attente = enCours && cible === `${tuile.key}:${tuile.valeur}`;
          return (
            <button
              key={`${tuile.key}:${tuile.valeur}`}
              type="button"
              aria-pressed={actif}
              disabled={!actif && tuile.total === 0}
              onClick={() => basculer(tuile.key, tuile.valeur)}
              className={`flex min-h-16 items-center gap-2.5 rounded-xl border p-2.5 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                actif ? "border-green-700 bg-green-50 ring-2 ring-green-700/20" : "border-gray-200 bg-white"
              } ${attente ? "animate-pulse" : ""}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tuile.bulle}`}>
                <tuile.icon size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-xl font-black leading-tight tabular-nums text-gray-900">
                  <Compteur valeur={tuile.total} />
                </span>
                <span className="block truncate text-xs font-medium text-gray-600">{tuile.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
