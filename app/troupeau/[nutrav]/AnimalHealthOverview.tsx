"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowLeft, ArrowRight, CalendarClock, CircleCheck, HeartPulse, Plus, Syringe } from "lucide-react";
import type { ActionPrevue } from "@/lib/vaccine-grid";
import { nomVaccinComparable } from "@/lib/vaccine-history";
import type { LigneHistoriqueVaccinalSante } from "@/lib/vaccine-health-history";
import styles from "./AnimalHealthOverview.module.css";

const views = [
  { id: "vaccins-a-faire", label: "À suivre", icon: CalendarClock },
  { id: "vaccins-faits", label: "Vaccins", icon: Syringe },
  { id: "soins", label: "Soins", icon: HeartPulse },
] as const;
type View = (typeof views)[number]["id"];

const periodOptions = [
  { id: "due", label: "À faire ou en retard" },
  { id: "soon", label: "Bientôt" },
  { id: "later", label: "Plus tard" },
] as const;
type Period = (typeof periodOptions)[number]["id"];

type HealthAction = Pick<ActionPrevue, "protocoleId" | "etapeId" | "etapeLabel" | "medicamentNom" | "statut" | "dateMin" | "dateMax">;

const statuses = {
  EN_RETARD: { label: "En retard", color: "bg-rose-100 text-rose-900", dateLabel: "Échéance du" },
  A_FAIRE: { label: "À faire", color: "bg-amber-100 text-amber-950", dateLabel: "Jusqu’au" },
  BIENTOT: { label: "Bientôt", color: "bg-sky-100 text-sky-900", dateLabel: "Dès le" },
  PREVU: { label: "Prévu", color: "bg-slate-100 text-slate-700", dateLabel: "Dès le" },
} satisfies Record<ActionPrevue["statut"], { label: string; color: string; dateLabel: string }>;

const fullFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const shortFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });

type TimelineItem = { key: string; date: Date; title: string; detail?: string };

const vaccineStatus = {
  due: { label: "Vaccins à faire", color: "bg-rose-100 text-rose-950" },
  review: { label: "Vaccins à vérifier", color: "bg-amber-100 text-amber-950" },
  current: { label: "À jour selon le planning", color: "bg-emerald-100 text-emerald-950" },
  unknown: { label: "Statut vaccinal indéterminé", color: "bg-slate-100 text-slate-800" },
};

function Timeline<T extends TimelineItem>({ items, renderDetail, label }: {
  items: T[];
  renderDetail: (item: T) => ReactNode;
  label: string;
}) {
  const [selected, setSelected] = useState(items[0].key);
  const desiredIndex = items.findIndex((item) => item.key === selected);
  const index = Math.max(0, desiredIndex);
  const current = items[index];
  const railRef = useRef<HTMLUListElement>(null);

  function select(indexToSelect: number) {
    setSelected(items[indexToSelect].key);
    const rail = railRef.current;
    const card = rail?.children.item(indexToSelect);
    if (rail && card) {
      const railBounds = rail.getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      if (bounds.left < railBounds.left || bounds.right > railBounds.right) {
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
        rail.scrollBy({ left: bounds.left - railBounds.left, behavior: motion });
      }
    }
  }

  return (
    <div className="space-y-3">
      {items.length > 1 && <>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-emerald-950">{label}</p>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Acte précédent" disabled={index === 0} onClick={() => select(index - 1)}
              className="grid size-11 place-items-center rounded-full border border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50 disabled:opacity-35">
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Acte suivant" disabled={index === items.length - 1} onClick={() => select(index + 1)}
              className="grid size-11 place-items-center rounded-full border border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50 disabled:opacity-35">
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ul ref={railRef} aria-label={label} className="flex min-w-0 snap-x snap-proximity gap-2 overflow-x-auto px-1 pb-2 pt-1">
          {items.map((item, position) => (
            <li key={item.key} className="w-[8.5rem] shrink-0 snap-start sm:w-40">
              <button type="button" aria-pressed={item.key === current.key} onClick={() => select(position)}
                className={`flex h-full min-h-24 w-full flex-col items-start gap-1 rounded-2xl border px-3 py-2.5 text-left transition-colors ${item.key === current.key ? "border-emerald-900 bg-emerald-900 text-white" : "border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50"}`}>
                <span className="w-full break-words text-sm font-bold leading-snug">{item.title}</span>
                {item.detail && <span className="w-full break-words text-xs font-medium">{item.detail}</span>}
                <time dateTime={item.date.toISOString().slice(0, 10)}
                  className={`mt-auto pt-1 text-xs font-medium ${item.key === current.key ? "text-emerald-100" : "text-slate-700"}`}>
                  {shortFormat.format(item.date)}
                </time>
              </button>
            </li>
          ))}
        </ul>
      </>}
      <div aria-live="polite">
        <div key={current.key} className={styles.reveal}>{renderDetail(current)}</div>
      </div>
    </div>
  );
}

function viewFromHash(hash: string): View {
  if (hash === "#vaccins-faits") return "vaccins-faits";
  if (hash === "#soins" || hash.startsWith("#traitement-")) return "soins";
  return "vaccins-a-faire";
}

function dateOfAction(action: HealthAction) {
  return action.statut === "EN_RETARD" || action.statut === "A_FAIRE" ? action.dateMax : action.dateMin;
}

export default function AnimalHealthOverview({ actions, history, active, uncertain, assessment, careHref, mhe, careCount, children }: {
  actions: HealthAction[];
  history: LigneHistoriqueVaccinalSante[];
  active: boolean;
  uncertain: boolean;
  assessment: keyof typeof vaccineStatus;
  careHref: string;
  mhe: { vendable: boolean; reason: string };
  careCount: number;
  children: ReactNode;
}) {
  const [view, setView] = useState<View>("vaccins-a-faire");
  const [chosenPeriod, setChosenPeriod] = useState<Period | null>(null);
  const [productFilter, setProductFilter] = useState<string | null>(null);
  const [requestedTreatment, setRequestedTreatment] = useState<string | null>(null);
  const [returnToVaccins, setReturnToVaccins] = useState(false);

  useEffect(() => {
    function syncHash() {
      const hash = window.location.hash;
      setView(viewFromHash(hash));
      setRequestedTreatment(hash.startsWith("#traitement-") ? hash.slice(1) : null);
      setReturnToVaccins(false);
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  useEffect(() => {
    if (view !== "soins" || !requestedTreatment) return;
    const target = document.getElementById(requestedTreatment);
    for (let panel = target?.closest("details"); panel; panel = panel.parentElement?.closest("details")) panel.open = true;
    target?.scrollIntoView({ block: "start" });
    target?.querySelector<HTMLButtonElement>('button[aria-label="Modifier le traitement"]')?.focus({ preventScroll: true });
  }, [requestedTreatment, view]);

  function openView(next: View, treatmentId?: string) {
    setView(next);
    setRequestedTreatment(treatmentId ?? null);
    setReturnToVaccins(view === "vaccins-faits" && Boolean(treatmentId));
    window.history.replaceState(window.history.state, "", `#${treatmentId ?? next}`);
  }

  const due = actions.filter((action) => action.statut === "EN_RETARD" || action.statut === "A_FAIRE")
    .sort((a, b) => Number(b.statut === "EN_RETARD") - Number(a.statut === "EN_RETARD") || a.dateMax.getTime() - b.dateMax.getTime());
  const soon = actions.filter((action) => action.statut === "BIENTOT").sort((a, b) => a.dateMin.getTime() - b.dateMin.getTime());
  const later = actions.filter((action) => action.statut === "PREVU").sort((a, b) => a.dateMin.getTime() - b.dateMin.getTime());
  const actionsByPeriod = { due, soon, later };
  const period = chosenPeriod ?? (due.length || !actions.length ? "due" : soon.length ? "soon" : "later");
  const reminders = actionsByPeriod[period].map((action) => ({
    ...action,
    key: JSON.stringify([action.protocoleId, action.etapeId, action.dateMin]),
    date: dateOfAction(action),
    title: action.medicamentNom,
    detail: statuses[action.statut].label,
  }));
  const injections = history.filter((acte) => !productFilter || nomVaccinComparable(acte.medicament) === nomVaccinComparable(productFilter))
    .map((acte, index) => ({
      ...acte,
      key: `${acte.sourceType}:${acte.sourceId ?? index}:${acte.date.toISOString()}`,
      title: acte.medicament,
      detail: acte.etape === "Injection" ? undefined : acte.etape,
    }));
  const counts = { "vaccins-a-faire": due.length + soon.length + later.length, "vaccins-faits": history.length, soins: careCount };

  return (
    <div className="scroll-mt-24 overflow-hidden rounded-[1.65rem] border border-emerald-200 bg-[#f7faf6] shadow-sm">
      <header className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 p-4 text-white sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="flex items-center gap-2 text-xl font-bold tracking-tight">
              <HeartPulse size={22} className="text-emerald-200" aria-hidden="true" /> Suivi santé
            </h3>
            {active && <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${vaccineStatus[assessment].color}`}>
              {assessment === "current" && <CircleCheck size={14} aria-hidden="true" />}
              {vaccineStatus[assessment].label}
            </span>}
          </div>
          {active && <Link href={careHref} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-100 px-4 text-sm font-bold text-emerald-950 hover:bg-white">
            <Plus size={18} aria-hidden="true" /> Noter un soin
          </Link>}
        </div>
        <nav aria-label="Vues du suivi santé" className="mt-4 grid grid-cols-3 gap-2">
          {views.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={view === id} aria-controls={id} onClick={() => {
              if (id === "vaccins-faits") setProductFilter(null);
              openView(id);
            }} className={`flex min-h-[4rem] min-w-0 flex-col items-start justify-between gap-1 rounded-xl border p-2 text-left transition-colors sm:flex-row sm:items-center sm:px-3 ${view === id ? "border-white bg-white text-emerald-950" : "border-emerald-600 bg-emerald-800 text-white hover:bg-emerald-700"}`}>
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold sm:text-sm">
                <Icon size={16} aria-hidden="true" className="shrink-0" /> {label}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${view === id ? "bg-emerald-100" : "bg-emerald-700"}`}>{counts[id]}</span>
            </button>
          ))}
        </nav>
      </header>

      <section id="vaccins-a-faire" hidden={view !== "vaccins-a-faire"} aria-labelledby="vaccins-suivi" className={`scroll-mt-24 p-3 sm:p-5 ${styles.reveal}`}>
        <h4 id="vaccins-suivi" className="sr-only">Vaccins à suivre</h4>
        {active ? (
          <>
            <div role="group" aria-label="Période des échéances" className="mb-3 flex flex-wrap gap-1.5">
              {periodOptions.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={id === period} onClick={() => setChosenPeriod(id)}
                  className={`min-h-11 rounded-full border px-3 text-xs font-bold transition-colors sm:text-sm ${id === period ? "border-emerald-800 bg-emerald-100 text-emerald-950" : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"}`}>
                  {label} · {actionsByPeriod[id].length}
                </button>
              ))}
            </div>
            {reminders.length === 0 ? <p className="rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-700">
              Aucune échéance calculée pour cette période.
            </p> : (
              <Timeline key={period} label="Échéances vaccinales" items={reminders} renderDetail={(action) => {
                const status = statuses[action.statut];
                return (
                  <article className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5">
                    <h5 className="break-words text-xl font-bold text-emerald-950">{action.medicamentNom}</h5>
                    {action.etapeLabel !== action.medicamentNom && <p className="text-sm text-slate-600">{action.etapeLabel}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status.color}`}>{status.label}</span>
                      <p className="text-sm text-slate-700">{status.dateLabel} <time dateTime={action.date.toISOString().slice(0, 10)}>{fullFormat.format(action.date)}</time></p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-5">
                      <button type="button" onClick={() => { setProductFilter(action.medicamentNom); openView("vaccins-faits"); }}
                        className="inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-bold text-emerald-900 underline underline-offset-2">
                        <ArrowDownRight size={16} aria-hidden="true" /> Voir l’historique de ce vaccin
                      </button>
                    </div>
                  </article>
                );
              }} />
            )}
            {uncertain && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">Des données vaccinales sont à vérifier dans le tableau vaccinal.</p>}
          </>
        ) : <p className="rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-700">Le planning concerne les animaux actifs.</p>}
        <details className="mt-2 text-sm text-slate-700">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Statut MHE calculé</summary>
          <p className="pb-2">{mhe.vendable ? "Protocole MHE complet" : mhe.reason}</p>
        </details>
      </section>

      <section id="vaccins-faits" hidden={view !== "vaccins-faits"} aria-labelledby="vaccins-faits-title" className={`min-w-0 scroll-mt-24 p-3 sm:p-5 ${styles.reveal}`}>
        <h4 id="vaccins-faits-title" className="sr-only">Vaccins faits</h4>
        {productFilter && <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-emerald-100 px-3 py-1 text-sm text-emerald-950">
          <span className="break-words font-bold">{productFilter}</span>
          <button type="button" onClick={() => setProductFilter(null)} className="min-h-11 font-semibold underline underline-offset-2">Voir tous les vaccins</button>
        </div>}
        {injections.length === 0 ? <p className="rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-700">
          {productFilter ? "Aucun acte daté pour ce vaccin." : "Aucun vaccin daté enregistré."}
        </p> : (
          <Timeline key={productFilter ?? "all"} label="Frise des vaccins" items={injections} renderDetail={(acte) => (
            <article className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5">
              <h5 className="break-words text-xl font-bold text-emerald-950">{acte.medicament}</h5>
              <time dateTime={acte.date.toISOString().slice(0, 10)} className="text-sm font-medium text-slate-600">{fullFormat.format(acte.date)}</time>
              <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <div><dt className="text-slate-600">Étape</dt><dd className="font-semibold">{acte.etape}</dd></div>
                {acte.voie && <div><dt className="text-slate-600">Voie</dt><dd className="font-semibold">{acte.voie}</dd></div>}
                {acte.dose != null && <div><dt className="text-slate-600">Dose</dt><dd className="font-semibold">{String(acte.dose).replace(".", ",")}{acte.unite ? ` ${acte.unite}` : ""}</dd></div>}
              </dl>
              {acte.sourceType === "TRAITEMENT" && acte.sourceId && (
                <button type="button" onClick={() => openView("soins", `traitement-${acte.sourceId}`)}
                  className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-emerald-900 underline underline-offset-2">
                  Voir le traitement associé
                </button>
              )}
            </article>
          )} />
        )}
      </section>

      <section id="soins" hidden={view !== "soins"} aria-label="Soins et événements" className={`scroll-mt-24 p-3 sm:p-5 ${styles.reveal}`}>
        {returnToVaccins && <button type="button" onClick={() => {
          openView("vaccins-faits");
          document.getElementById("vaccins-faits")?.parentElement?.scrollIntoView({ block: "start" });
        }} className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald-900 underline underline-offset-2">
          <ArrowLeft size={16} aria-hidden="true" /> Revenir aux vaccins
        </button>}
        <div key={requestedTreatment ?? "soins"}>{children}</div>
      </section>
      <footer className="border-t border-emerald-100 px-3 sm:px-5">
        <Link href="/sanitaire/vaccins" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-900 underline underline-offset-2">
          Tableau vaccinal du troupeau
        </Link>
      </footer>
    </div>
  );
}
