import Link from "next/link";
import { CalendarClock, ChevronDown, Plus, Syringe } from "lucide-react";
import type { ActionPrevue } from "@/lib/vaccine-grid";
import type { LigneHistoriqueVaccinalSante } from "@/lib/vaccine-health-history";
import { formatDate } from "@/lib/utils";

const statuses = {
  EN_RETARD: { label: "En retard", color: "bg-red-100 text-red-900", dateLabel: "Échéance du" },
  A_FAIRE: { label: "À faire", color: "bg-amber-100 text-amber-950", dateLabel: "Jusqu’au" },
  BIENTOT: { label: "Bientôt", color: "bg-sky-100 text-sky-900", dateLabel: "Dès le" },
  PREVU: { label: "Prévu", color: "bg-slate-100 text-slate-700", dateLabel: "Dès le" },
} satisfies Record<ActionPrevue["statut"], { label: string; color: string; dateLabel: string }>;

function Echeances({ actions }: { actions: ActionPrevue[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {actions.map((action) => {
        const status = statuses[action.statut];
        const date = action.statut === "EN_RETARD" || action.statut === "A_FAIRE" ? action.dateMax : action.dateMin;
        return (
          <li key={JSON.stringify([action.protocoleId, action.etapeId, action.dateMin])} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-bold text-slate-900">{action.medicamentNom}</p>
              {action.etapeLabel !== action.medicamentNom && <p className="break-words text-sm text-slate-600">{action.etapeLabel}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span className={`rounded-md px-2 py-1 text-xs font-semibold ${status.color}`}>{status.label}</span>
              <span>{status.dateLabel} <time dateTime={date.toISOString().slice(0, 10)}>{formatDate(date)}</time></span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Injections({ history }: { history: LigneHistoriqueVaccinalSante[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {history.map((acte, index) => {
        const administration = [
          acte.etape,
          acte.voie,
          acte.dose == null ? null : `${String(acte.dose).replace(".", ",")}${acte.unite ? ` ${acte.unite}` : ""}`,
        ].filter(Boolean).join(" · ");
        return (
          <li key={`${acte.sourceType}:${acte.sourceId ?? index}:${acte.date.toISOString()}`} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3 text-sm">
            <div className="min-w-0">
              <p className="break-words font-bold text-slate-900">{acte.medicament}</p>
              <p className="text-slate-600">{administration}</p>
            </div>
            <time className="text-slate-700" dateTime={acte.date.toISOString().slice(0, 10)}>{formatDate(acte.date)}</time>
            {acte.sourceType === "TRAITEMENT" && acte.sourceId && (
              <a href={`#traitement-${acte.sourceId}`} className="inline-flex min-h-11 w-full items-center font-semibold text-green-800 underline">Voir le traitement</a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function AnimalHealthOverview({ actions, history, active, uncertain, careHref, mhe }: {
  actions: ActionPrevue[];
  history: LigneHistoriqueVaccinalSante[];
  active: boolean;
  uncertain: boolean;
  careHref: string;
  mhe: { vendable: boolean; reason: string };
}) {
  const due = actions.filter((action) => action.statut === "EN_RETARD" || action.statut === "A_FAIRE")
    .sort((a, b) => Number(b.statut === "EN_RETARD") - Number(a.statut === "EN_RETARD") || a.dateMax.getTime() - b.dateMax.getTime());
  const soon = actions.filter((action) => action.statut === "BIENTOT")
    .sort((a, b) => a.dateMin.getTime() - b.dateMin.getTime());
  const later = actions.filter((action) => action.statut === "PREVU")
    .sort((a, b) => a.dateMin.getTime() - b.dateMin.getTime());

  return (
    <>
      <section id="vaccins-a-faire" aria-labelledby="vaccins-suivi" className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-emerald-100 bg-emerald-50 px-4 py-3">
          <h3 id="vaccins-suivi" className="flex items-center gap-2 text-lg font-bold text-emerald-950">
            <CalendarClock size={20} aria-hidden="true" /> Vaccins à suivre
          </h3>
          {active && <Link href={careHref} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-green-800 px-3 text-sm font-semibold text-white hover:bg-green-900">
            <Plus size={16} aria-hidden="true" /> Noter un soin
          </Link>}
        </div>
        <nav aria-label="Dans le suivi santé" className="flex flex-wrap gap-x-4 border-b border-slate-100 px-4 text-sm font-semibold text-green-900">
          <a href="#vaccins-faits" className="inline-flex min-h-11 items-center underline underline-offset-2">Injections faites ({history.length})</a>
          <a href="#soins" className="inline-flex min-h-11 items-center underline underline-offset-2">Soins et événements</a>
          <Link href="/sanitaire/vaccins" className="inline-flex min-h-11 items-center underline underline-offset-2">Tableau vaccinal</Link>
        </nav>
        <div className="divide-y divide-slate-100 px-4">
          {active && (
            <>
              <div className="py-3">
                <h4 className="font-bold text-slate-900">À faire ou en retard ({due.length})</h4>
                {due.length > 0 ? <Echeances actions={due} /> : <p className="mt-1 text-sm text-slate-600">Aucune échéance à faire ou en retard dans le planning.</p>}
              </div>
              {soon.length > 0 && <div className="py-3">
                <h4 className="font-bold text-slate-900">Bientôt ({soon.length})</h4>
                <Echeances actions={soon} />
              </div>}
              {later.length > 0 && <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
                  <ChevronDown size={16} className="group-open:rotate-180" aria-hidden="true" /> Plus tard ({later.length})
                </summary>
                <Echeances actions={later} />
              </details>}
              {uncertain && <p className="py-3 text-sm font-semibold text-amber-900">Des données vaccinales sont à vérifier dans le tableau vaccinal.</p>}
            </>
          )}
          {!active && <p className="py-3 text-sm text-slate-600">Le planning concerne les animaux actifs.</p>}
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
              <ChevronDown size={16} className="group-open:rotate-180" aria-hidden="true" /> Statut MHE calculé
            </summary>
            <p className="pb-3 text-sm text-slate-700">{mhe.vendable ? "Protocole MHE complet" : mhe.reason}</p>
          </details>
        </div>
      </section>

      <section id="vaccins-faits" aria-labelledby="vaccins-faits-title" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <h3 id="vaccins-faits-title" className="flex items-center gap-2 font-bold text-slate-900">
          <Syringe size={18} aria-hidden="true" /> Injections faites
        </h3>
        {history.length === 0 && <p className="mt-2 text-sm text-slate-600">Aucune injection datée enregistrée.</p>}
        <Injections history={history.slice(0, 5)} />
        {history.length > 5 && <details className="group border-t border-slate-100">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-green-900 [&::-webkit-details-marker]:hidden">
            <ChevronDown size={16} className="group-open:rotate-180" aria-hidden="true" /> Injections plus anciennes ({history.length - 5})
          </summary>
          <Injections history={history.slice(5)} />
        </details>}
      </section>
    </>
  );
}
