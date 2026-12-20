"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, Baby, ChevronDown, HeartPulse, Scale } from "lucide-react";
import BreedingDateEditor from "@/components/BreedingDateEditor";

const categories = {
  repro: { label: "Repro", icon: Baby, color: "bg-purple-100 text-purple-800" },
  sante: { label: "Santé", icon: HeartPulse, color: "bg-rose-100 text-rose-800" },
  pesees: { label: "Pesées", icon: Scale, color: "bg-sky-100 text-sky-800" },
};

export type JournalEntry = {
  id: string;
  date: string;
  category: keyof typeof categories;
  title: string;
  detail?: string;
  link?: { href: string; label: string };
  calves?: { href: string; label: string }[];
  breedingId?: string;
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
const filters = ["all", "repro", "sante", "pesees"] as const;
const pageSize = 8;

export default function AnimalJournal({ entries, alerts, registryHref, initialLimit = pageSize }: {
  entries: JournalEntry[];
  alerts: { key: string; label: string; date: string; late: boolean; href: string }[];
  registryHref?: string;
  initialLimit?: number;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [limit, setLimit] = useState(initialLimit);
  const visible = filter === "all" ? entries : entries.filter((entry) => entry.category === filter);

  return (
    <section aria-labelledby="journal-title" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-emerald-50 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h3 id="journal-title" className="flex items-center gap-2 text-lg font-bold text-emerald-950">
            <Activity size={20} aria-hidden="true" /> Journal de vie
          </h3>
          {registryHref && <Link href={registryHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-900 underline underline-offset-2">
            Registre saillies et IA
          </Link>}
        </div>
        {alerts.length > 0 && (
          <ul aria-label="À faire" className="mt-1 grid gap-2 sm:grid-cols-2">
            {alerts.map((alert) => (
              <li key={alert.key}>
                <Link href={alert.href} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 hover:bg-amber-100">
                  <strong>{alert.label}</strong>
                  <span>{alert.late ? "En retard · échéance du" : "À faire jusqu’au"} {dateFormat.format(new Date(alert.date))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="p-3 sm:px-5">
        <div role="group" aria-label="Filtrer le journal" className="flex flex-wrap gap-1">
          {filters.map((key) => (
            <button key={key} type="button" aria-pressed={key === filter}
              onClick={() => { setFilter(key); setLimit(initialLimit); }}
              className={`min-h-11 rounded-xl px-2.5 text-sm font-semibold sm:px-4 ${key === filter ? "bg-green-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
              {key === "all" ? "Tout" : categories[key].label}
            </button>
          ))}
        </div>
        {visible.length === 0 && <p className="py-4 text-sm text-slate-600">Aucun événement enregistré dans cette vue.</p>}
        <ol className="mt-2 divide-y divide-slate-100">
          {visible.slice(0, limit).map((entry) => {
            const { icon: Icon, color } = categories[entry.category];
            return (
              <li key={entry.id}>
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg px-1 py-2 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                    <span className={`rounded-lg p-2 ${color}`}><Icon size={16} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">{entry.title}</span>
                    <time className="shrink-0 text-right text-xs text-slate-600 sm:text-sm" dateTime={entry.date}>
                      {dateFormat.format(new Date(entry.date))}
                    </time>
                    <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-slate-500 group-open:rotate-180" />
                  </summary>
                  <div className="ml-10 rounded-lg bg-slate-50 px-3 py-1 text-sm text-slate-700">
                    {entry.detail && <p className="pt-2">{entry.detail}</p>}
                    {entry.breedingId && <BreedingDateEditor id={entry.breedingId} date={entry.date} />}
                    {entry.calves?.map((calf) => <Link key={calf.href} href={calf.href} className="flex min-h-11 items-center font-semibold text-green-800 underline">{calf.label}</Link>)}
                    {entry.link && <Link href={entry.link.href} className="flex min-h-11 items-center font-semibold text-green-800 underline">{entry.link.label}</Link>}
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
        {visible.length > limit && (
          <button type="button" onClick={() => setLimit(limit + pageSize)}
            className="mt-2 min-h-11 text-sm font-semibold text-green-800 underline underline-offset-2">{initialLimit === 3 && limit === 3 ? "Voir la suite du journal" : "Voir les événements plus anciens"}</button>
        )}
      </div>
    </section>
  );
}
