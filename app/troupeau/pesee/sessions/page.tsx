import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, Scale, Search } from "lucide-react";
import {
  getUnlinkedWeighingHistory,
  getWeighingSessionHistory,
  normalizeWeighingHistoryDate,
  statusLabel,
  weighingHistoryDay,
  WEIGHING_SESSION_FILTERS,
} from "@/lib/weighing-session-history";
import { isWeighingSessionStatus, type WeighingSessionStatus } from "@/lib/weighing-sessions";

export const dynamic = "force-dynamic";

const HISTORY_PATH = "/troupeau/pesee/sessions";
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris",
});
function formatDay(day: string) {
  return dateFormat.format(new Date(day + "T12:00:00.000Z"));
}

export default async function WeighingSessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string; page?: string; q?: string; date?: string; vue?: string }>;
}) {
  const params = await searchParams;
  const legacyView = params.vue === "anciennes";
  const status = !legacyView && isWeighingSessionStatus(params.statut ?? null) ? params.statut as WeighingSessionStatus : undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const date = normalizeWeighingHistoryDate(params.date);
  const input = { page, limit: 12, status, query, date };
  const result = legacyView ? null : await getWeighingSessionHistory(input);
  const legacy = legacyView ? await getUnlinkedWeighingHistory(input) : null;
  const total = result?.total ?? legacy?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / input.limit));

  const hrefFor = (nextPage: number, nextStatus: WeighingSessionStatus | undefined, old = legacyView, keepSearch = true) => {
    const search = new URLSearchParams();
    if (old) search.set("vue", "anciennes");
    else if (nextStatus) search.set("statut", nextStatus);
    if (keepSearch && query) search.set("q", query);
    if (keepSearch && date) search.set("date", date);
    if (nextPage > 1) search.set("page", String(nextPage));
    return HISTORY_PATH + (search.size ? "?" + search : "");
  };
  const chip = (active: boolean) => `flex min-h-11 shrink-0 items-center rounded-xl border px-3 text-sm font-semibold ${active ? "border-green-800 bg-green-800 text-white" : "border-gray-200 bg-white text-gray-800"}`;

  return (
    <main className="mx-auto max-w-5xl px-3 py-4 pb-24 text-gray-950">
      <header className="flex flex-wrap items-center gap-3">
        <Link href="/troupeau" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-gray-200 bg-white" aria-label="Retour au troupeau">
          <ArrowLeft size={22} />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold sm:text-2xl">Historique des pesées</h1>
          <p className="text-sm text-gray-600">{total} {legacyView ? "date" : "séance"}{total > 1 ? "s" : ""}</p>
        </div>
        <Link href="/troupeau/pesee" className="flex min-h-11 items-center gap-2 rounded-xl bg-green-800 px-3 text-sm font-bold text-white">
          <Plus size={18} /> Faire une pesée
        </Link>
      </header>

      <nav aria-label="Type d’historique" className="mt-4 flex flex-wrap gap-2">
        <Link href={hrefFor(1, undefined, false)} className={chip(!legacyView)} aria-current={!legacyView ? "page" : undefined}>Séances enregistrées</Link>
        <Link href={hrefFor(1, undefined, true)} className={chip(legacyView)} aria-current={legacyView ? "page" : undefined}>Pesées sans séance</Link>
      </nav>

      <form method="get" action={HISTORY_PATH} className="mt-3 flex flex-wrap items-end gap-2 rounded-2xl border border-gray-200 bg-white p-3">
        {legacyView && <input type="hidden" name="vue" value="anciennes" />}
        {status && <input type="hidden" name="statut" value={status} />}
        <label className="min-w-[10rem] flex-1 text-xs font-semibold text-gray-600">
          Animal
          <input type="search" name="q" defaultValue={query} maxLength={100} placeholder="Numéro ou nom" className="mt-1 block min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900" />
        </label>
        <label className="min-w-[9rem] text-xs font-semibold text-gray-600">
          {legacyView ? "Date de pesée" : "Date de séance ou de pesée"}
          <input type="date" name="date" defaultValue={date} className="mt-1 block min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base text-gray-900" />
        </label>
        <button type="submit" className="flex min-h-11 items-center gap-2 rounded-lg bg-green-800 px-3 font-semibold text-white"><Search size={17} /> Rechercher</button>
        {(query || date) && <Link href={hrefFor(1, status, legacyView, false)} className="flex min-h-11 items-center px-2 text-sm font-semibold text-green-800 underline">Effacer</Link>}
      </form>

      {result && <>
        <nav aria-label="Filtrer les séances" className="mt-3 flex flex-wrap gap-2">
          {WEIGHING_SESSION_FILTERS.map((filter) => (
            <Link key={filter.label} href={hrefFor(1, filter.status)} className={chip(filter.status === status)} aria-current={filter.status === status ? "page" : undefined}>
              {filter.label}
            </Link>
          ))}
        </nav>

        {result.items.length === 0 ? (
          <div className="mt-6 border-y border-gray-200 py-8 text-center">
            <Scale className="mx-auto text-gray-500" />
            <p className="mt-2 font-semibold">Aucune séance dans ce filtre</p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="hidden grid-cols-[1.4fr_0.85fr_0.8fr_0.8fr_1fr_1fr_auto] gap-3 px-3 text-xs font-semibold text-gray-600 md:grid">
              <span>Date</span><span>Statut</span><span>Animaux</span><span>Sexes</span><span>Poids moyen</span><span>GMQ moyen</span><span />
            </div>
            {result.items.map((session) => {
              const sessionDay = weighingHistoryDay(new Date(session.startedAt));
              const dates = session.weighingDates;
              const actual = dates.length === 1 ? formatDay(dates[0]) : dates.length > 1
                ? `${formatDay(dates[0])} – ${formatDay(dates[dates.length - 1])}` : null;
              return (
                <article key={session.id} className="rounded-2xl border border-gray-200 bg-white p-3 shadow-sm md:grid md:grid-cols-[1.4fr_0.85fr_0.8fr_0.8fr_1fr_1fr_auto] md:items-center md:gap-3">
                  <div>
                    <p className="font-bold">{formatDay(sessionDay)}</p>
                    {actual && (dates.length > 1 || dates[0] !== sessionDay) && <p className="text-xs text-gray-500">Pesées : {actual}</p>}
                  </div>
                  <p className="mt-1 text-sm font-semibold md:mt-0">{statusLabel(session.status)}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm md:contents">
                    <p><strong>{session.count}</strong> animaux</p>
                    <p>{session.males} M · {session.females} F</p>
                    <p>{session.averageWeight === null ? "-" : `${session.averageWeight} kg`}</p>
                    <div><p>{session.averageGmq === null ? "-" : `${session.averageGmq.toFixed(1).replace(".", ",")} kg/j`}</p>
                      {session.hasSimulation && <p className="text-xs font-semibold text-green-800">Simulation enregistrée</p>}
                    </div>
                  </div>
                  <Link href={`/troupeau/pesee/sessions/${session.id}`} className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-green-800 px-3 text-sm font-bold text-green-800 md:mt-0">
                    {session.status === "ACTIVE" ? "Ouvrir" : "Consulter"}
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </>}

      {legacy && <section className="mt-4 space-y-3" aria-label="Pesées sans séance">
        <p className="rounded-xl bg-green-50 p-3 text-sm text-green-950">Ces pesées n’ont pas été rattachées à une séance. Elles sont regroupées par date, sans créer de nouvelle séance.</p>
        {legacy.items.length === 0 && <p className="my-8 text-center text-gray-600">Aucune pesée dans cette recherche.</p>}
        {legacy.items.map(({ day, rows }) => (
          <details key={day} className="rounded-2xl border border-gray-200 bg-white p-3">
            <summary className="min-h-11 cursor-pointer py-2 font-bold">{formatDay(day)} <span className="ml-2 text-sm font-normal text-gray-600">{rows.length} pesée{rows.length > 1 ? "s" : ""}</span></summary>
            <table className="mt-2 w-full table-fixed text-sm">
              <thead className="text-left text-xs text-gray-600"><tr><th>Animal</th><th className="w-12">Sexe</th><th className="w-24 text-right">Poids</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2"><Link href={`/troupeau/${row.animal.nutrav}`} className="font-semibold text-green-800 underline">{row.animal.nutrav}{row.animal.nobovi ? " · " + row.animal.nobovi : ""}</Link></td>
                    <td>{row.animal.sexbov}</td><td className="text-right font-semibold">{row.poids} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ))}
      </section>}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3">
          <Link aria-label="Page précédente" aria-disabled={page <= 1} href={hrefFor(Math.max(1, page - 1), status)} className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border ${page <= 1 ? "pointer-events-none text-gray-300" : "border-gray-400"}`}><ChevronLeft /></Link>
          <span className="text-sm font-semibold">Page {page} sur {pages}</span>
          <Link aria-label="Page suivante" aria-disabled={page >= pages} href={hrefFor(Math.min(pages, page + 1), status)} className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border ${page >= pages ? "pointer-events-none text-gray-300" : "border-gray-400"}`}><ChevronRight /></Link>
        </nav>
      )}
    </main>
  );
}
