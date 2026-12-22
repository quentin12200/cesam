"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, RefreshCw, ScanLine } from "lucide-react";
import EchoRecap from "../EchoRecap";
import type { EchoHistoryDay } from "@/lib/echo-history";

type Bull = { id: string; nupere: string; nopere: string | null };

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export default function EchoHistoryPage() {
  const [days, setDays] = useState<EchoHistoryDay[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const [bulls, setBulls] = useState<Bull[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [bullError, setBullError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/echographies?liste=1", { cache: "no-store" });
      if (!response.ok) throw Error();
      const { jours } = await response.json() as { jours: EchoHistoryDay[] };
      setDays(jours);
      setDay(current => current && jours.some(item => item.date === current) ? current : jours[0]?.date ?? null);
      setStatus("ready");
    } catch { setStatus("error"); }
  }, []);

  useEffect(() => {
    void refresh();
    fetch("/api/taureaux", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw Error();
        const data = await response.json();
        setBulls(data.taureaux ?? []);
      })
      .catch(() => setBullError(true));
  }, [refresh]);

  return (
    <main className="mx-auto max-w-6xl px-3 py-4 pb-20">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/reproduction" aria-label="Retour au suivi reproduction" className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white"><ArrowLeft size={20} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-emerald-950 sm:text-2xl">Séances d’échographie</h1>
          <p className="text-sm text-slate-500">Comptes rendus des résultats enregistrés.</p>
        </div>
        <Link href="/reproduction?filtre=JAUNE" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-3 text-sm font-bold text-white"><ScanLine size={17} /> À faire</Link>
      </header>
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
          <h2 className="font-bold text-emerald-950">Dates disponibles <span className="text-sm text-slate-500">({days.length})</span></h2>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-emerald-800" onClick={()=>void refresh()}><RefreshCw size={15} /> Actualiser</button>
        </div>
        {status === "loading" && <p role="status" className="p-3 text-sm text-slate-500">Chargement…</p>}
        {status === "error" && <p role="alert" className="p-3 text-sm text-red-700">Impossible de charger les dates. Réessayez.</p>}
        {status === "ready" && !days.length && <p className="p-3 text-sm text-slate-500">Aucune échographie enregistrée.</p>}
        {!!days.length && <div className="grid gap-2 overflow-y-auto p-2 sm:grid-cols-2 lg:grid-cols-3 max-h-56">
          {days.map(item => (
            <button type="button" aria-pressed={day === item.date} key={item.date} onClick={()=>setDay(item.date)} className={`flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left ${day === item.date ? "border-emerald-500 bg-emerald-50" : "border-slate-200 hover:bg-slate-50"}`}>
              <span><span className="block text-sm font-bold capitalize">{dateFormat.format(new Date(item.date + "T00:00:00Z"))}</span>
                <span className="text-xs text-slate-600">{item.total} résultat{item.total > 1 ? "s" : ""} · {item.pleines} pleine{item.pleines > 1 ? "s" : ""} · {item.vides} vide{item.vides > 1 ? "s" : ""}</span></span>
              <ChevronRight size={16} className="shrink-0 text-emerald-700" />
            </button>
          ))}
        </div>}
      </section>
      {bullError && <p role="alert" className="my-2 text-sm text-red-700">La liste des taureaux n’a pas pu être chargée.</p>}
      {day && <EchoRecap key={day} bulls={bulls} initialDay={day} standalone onSaved={()=>void refresh()} />}
      <p className="mt-3 text-xs text-slate-500">Les rapports reprennent les résultats actuellement conservés. Une ancienne échographie remplacée dans la fiche de gestation peut ne plus apparaître.</p>
    </main>
  );
}
