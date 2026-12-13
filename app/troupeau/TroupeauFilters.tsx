"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getActiveTroupeauFilters,
  normalizeTroupeauFilters,
  resetTroupeauSearchParams,
  TROUPEAU_CATEGORY_OPTIONS,
  TROUPEAU_HEALTH_OPTIONS,
  TROUPEAU_REPRODUCTION_OPTIONS,
  TROUPEAU_WEANING_OPTIONS,
  updateTroupeauSearchParams,
  type TroupeauFilterParams,
} from "@/lib/troupeau-filters";
import GroupeCreateButton from "./GroupeCreateButton";

interface Props {
  total: number;
  groups: { id: string; nom: string }[];
  params: TroupeauFilterParams;
}

interface FilterChoice {
  value: string;
  label: string;
}

const SEX_OPTIONS: FilterChoice[] = [
  { value: "F", label: "♀ Femelles" },
  { value: "M", label: "♂ Mâles" },
];

function filterUrl(params: URLSearchParams): string {
  const query = params.toString();
  return `/troupeau${query ? `?${query}` : ""}`;
}

function DesktopSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: readonly FilterChoice[];
  onChange: (value?: string) => void;
}) {
  return (
    <label className="relative shrink-0">
      <span className="sr-only">{label}</span>
      <select
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
        className={`h-10 lg:h-9 appearance-none rounded-lg border py-2 pl-3 pr-8 text-sm font-medium outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100 ${
          value ? "border-green-600 bg-green-50 text-green-800" : "border-gray-200 bg-white text-gray-700"
        }`}
      >
        <option value="">{label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-3 lg:top-2.5 text-gray-400" size={16} />
    </label>
  );
}

function MobileChoices({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: readonly FilterChoice[];
  onChange: (value?: string) => void;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">{label}</h3>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className={`min-h-10 rounded-full border px-3 text-sm font-medium ${
            !value ? "border-green-700 bg-green-700 text-white" : "border-gray-200 bg-white text-gray-700"
          }`}
        >
          Tous
        </button>
        {options.map((option) => {
          const active = value === option.value;
          return (
            <button
              type="button"
              key={option.value}
              onClick={() => onChange(active ? undefined : option.value)}
              className={`flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm font-medium ${
                active ? "border-green-700 bg-green-700 text-white" : "border-gray-200 bg-white text-gray-700"
              }`}
            >
              {active && <Check size={14} />}
              {option.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function TroupeauFilters({ total, groups, params }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = normalizeTroupeauFilters(params);
  const [query, setQuery] = useState(params.q ?? "");
  const filtersOpen = searchParams.get("filtres") === "1";
  const active = getActiveTroupeauFilters(filters, groups);

  // Recherche instantanée : on filtre 350 ms après la dernière frappe.
  // « dernierEnvoi » évite qu'un résultat arrivé en retard efface la saisie en cours.
  const dernierEnvoi = useRef(params.q ?? "");
  useEffect(() => {
    const valeur = params.q ?? "";
    if (valeur === dernierEnvoi.current) return;
    dernierEnvoi.current = valeur;
    setQuery(valeur);
  }, [params.q]);

  useEffect(() => {
    const valeur = query.trim();
    if (valeur === dernierEnvoi.current) return;
    const timer = window.setTimeout(() => {
      dernierEnvoi.current = valeur;
      const next = updateTroupeauSearchParams(new URLSearchParams(searchParams.toString()), "q", valeur || undefined);
      router.replace(filterUrl(next), { scroll: false });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, router, searchParams]);

  function navigate(next: URLSearchParams) {
    router.push(filterUrl(next), { scroll: false });
  }

  function setFilter(key: keyof TroupeauFilterParams, value?: string) {
    navigate(updateTroupeauSearchParams(new URLSearchParams(searchParams.toString()), key, value));
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    dernierEnvoi.current = query.trim();
    setFilter("q", query.trim() || undefined);
  }

  const filterTrigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (filtersOpen) closeButton.current?.focus();
  }, [filtersOpen]);

  function openFilters() {
    const next = new URLSearchParams(searchParams.toString());
    next.set("filtres", "1");
    navigate(next);
  }

  function closeFilters() {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("filtres");
    navigate(next);
    filterTrigger.current?.focus();
  }

  function reset() {
    navigate(resetTroupeauSearchParams(new URLSearchParams(searchParams.toString())));
  }

  const search = (
    <form onSubmit={submitSearch} className="relative w-full sm:min-w-48 sm:flex-1">
      <Search className="pointer-events-none absolute left-3 top-2.5 lg:top-2 text-gray-400" size={18} />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="N° travail, nom ou N° national…"
        aria-label="Rechercher un animal"
        className="h-10 lg:h-9 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
      />
    </form>
  );

  return (
    <div className="space-y-2 print:hidden">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white p-2 shadow-sm">
        {search}
        <DesktopSelect label="Catégorie" value={filters.categorie} options={TROUPEAU_CATEGORY_OPTIONS} onChange={(value) => setFilter("categorie", value)} />
        <button
          type="button"
          ref={filterTrigger}
          onClick={openFilters}
          aria-expanded={filtersOpen}
          aria-haspopup="dialog"
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold lg:h-9 ${
            active.length ? "bg-green-700 text-white" : "border border-gray-200 bg-white text-gray-700"
          }`}
        >
          <SlidersHorizontal size={17} />
          Filtres{active.length ? ` · ${active.length}` : ""}
        </button>
      </div>

      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Filtres actifs">
          {active.map((item) => (
            <button
              type="button"
              key={item.key}
              onClick={() => setFilter(item.key, undefined)}
              className="flex min-h-8 items-center gap-1 rounded-full bg-green-100 px-2.5 text-xs font-semibold text-green-800"
            >
              {item.label} <X size={13} />
            </button>
          ))}
          <button type="button" onClick={reset} className="min-h-8 px-2 text-xs font-semibold text-gray-500 underline">
            Réinitialiser
          </button>
        </div>
      )}

      <p className="text-xs font-medium text-gray-500 md:hidden" role="status">{total} {total === 1 ? "animal" : "animaux"}</p>

      {filtersOpen && (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-label="Filtres du troupeau"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeFilters();
            if (event.key !== "Tab") return;
            const buttons = event.currentTarget.querySelectorAll<HTMLElement>("button:not([tabindex='-1']):not([disabled]), summary");
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }}
        >
          <button type="button" tabIndex={-1} aria-label="Fermer les filtres" onClick={closeFilters} className="absolute inset-0 bg-black/35" />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-3xl bg-gray-50 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(42rem,calc(100vw_-_2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
              <div>
                <h2 className="font-bold text-gray-900">Filtres</h2>
                <p className="text-xs text-gray-500">{active.length} actif{active.length > 1 ? "s" : ""}</p>
              </div>
              <button ref={closeButton} type="button" onClick={closeFilters} className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100" aria-label="Fermer">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-5 p-4">
              <MobileChoices label="Sexe" value={filters.sexe} options={SEX_OPTIONS} onChange={(value) => setFilter("sexe", value)} />
              <MobileChoices label="Reproduction" value={filters.repro} options={TROUPEAU_REPRODUCTION_OPTIONS} onChange={(value) => setFilter("repro", value)} />
              <MobileChoices label="Sevrage" value={filters.sevrage} options={TROUPEAU_WEANING_OPTIONS} onChange={(value) => setFilter("sevrage", value)} />
              <MobileChoices label="Santé" value={filters.sanitaire} options={TROUPEAU_HEALTH_OPTIONS} onChange={(value) => setFilter("sanitaire", value)} />
              <details className="rounded-xl border border-gray-200 bg-white p-3">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between font-semibold text-gray-800">
                  Plus de filtres <ChevronDown size={18} />
                </summary>
                <div className="mt-4 space-y-5">
                  <MobileChoices label="Groupe / lot" value={filters.groupe} options={groups.map((group) => ({ value: group.id, label: group.nom }))} onChange={(value) => setFilter("groupe", value)} />
                  <MobileChoices label="Tarissement de la mère" value={filters.tarie} options={[{ value: "oui", label: "Tarie" }, { value: "non", label: "Non tarie" }]} onChange={(value) => setFilter("tarie", value)} />
                  <MobileChoices label="Tri" value={filters.tri} options={[{ value: "age_asc", label: "Plus jeunes" }, { value: "age_desc", label: "Plus âgés" }, { value: "velage_asc", label: "Vêlage le plus ancien" }, { value: "velage_desc", label: "Vêlage le plus récent" }]} onChange={(value) => setFilter("tri", value)} />
                  <GroupeCreateButton />
                </div>
              </details>
            </div>
            <div className="sticky bottom-0 flex gap-2 border-t border-gray-200 bg-white p-3">
              <button type="button" onClick={reset} className="min-h-12 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-700">
                Réinitialiser
              </button>
              <button type="button" onClick={closeFilters} className="min-h-12 flex-1 rounded-xl bg-green-700 px-4 text-sm font-bold text-white shadow">
                Voir les {total} {total > 1 ? "animaux" : "animal"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
