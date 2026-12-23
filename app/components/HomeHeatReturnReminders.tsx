"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Eye } from "lucide-react";
import HeatReturnReminder from "@/app/components/HeatReturnReminder";

interface Reminder {
  heatId: string;
  animalId: string;
  animalNumber: string;
  animalName: string | null;
  heatDate: string;
  day: number;
  hasBreedingAfterHeat: boolean;
}

const STORAGE_KEY = "cesam.home.hidden-heat-return.v1";
const RETENTION_MS = 90 * 86_400_000;

function readHidden(): Record<string, number> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(([, expiry]) => typeof expiry === "number" && expiry > Date.now())
    );
  } catch {
    return {};
  }
}

export default function HomeHeatReturnReminders({ reminders, compact = false }: { reminders: Reminder[]; compact?: boolean }) {
  const [hidden, setHidden] = useState<Record<string, number>>({});

  useEffect(() => {
    setHidden(readHidden());
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setHidden(readHidden());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function setVisibility(heatId: string, hide: boolean) {
    const next = { ...hidden, ...readHidden() };
    if (hide) next[heatId] = Date.now() + RETENTION_MS;
    else delete next[heatId];
    setHidden(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The current view still works when storage is disabled.
    }
  }

  const visible = reminders.filter((reminder) => !Object.hasOwn(hidden, reminder.heatId));
  const dismissed = reminders.filter((reminder) => Object.hasOwn(hidden, reminder.heatId));

  if (!reminders.length) return null;
  return (
    <details open={compact && visible.length > 0 ? true : undefined} className={compact?"group rounded-xl border border-amber-100 bg-[#f7f3e8]":"group rounded-xl border border-amber-200 bg-amber-50"}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-semibold text-amber-950 [&::-webkit-details-marker]:hidden">
        <Eye size={18} className="shrink-0" aria-hidden="true" />
        <span className="flex-1">Retours en chaleur à surveiller</span>
        <span aria-live="polite">{visible.length}</span>
        <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-2 px-2 pb-2">
        {visible.length === 0 && <p className="px-1 text-sm text-amber-900">Aucun rappel à afficher.</p>}
        {(compact ? visible.slice(0,2) : visible).map(({ heatId, ...reminder }) => (
          <HeatReturnReminder key={heatId} {...reminder} variant="home" compact={compact} onHide={() => setVisibility(heatId, true)} />
        ))}
        {compact && visible.length > 2 && <details className="rounded-lg border border-amber-100 px-2 py-1"><summary className="cursor-pointer min-h-9 flex items-center text-xs font-semibold text-amber-950">Voir les {visible.length-2} autres retours</summary><div className="space-y-2">{visible.slice(2).map(({heatId,...reminder})=><HeatReturnReminder key={heatId} {...reminder} variant="home" compact onHide={()=>setVisibility(heatId,true)}/>)}</div></details>}
        {dismissed.length > 0 && (
          <details className="rounded-lg border border-amber-200 bg-white px-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-amber-950">
              Rappels masqués ({dismissed.length})
            </summary>
            {dismissed.map(({ heatId, animalNumber, animalName }) => (
              <div key={heatId} className="flex flex-wrap items-center justify-between gap-x-2 border-t border-amber-100 px-1 text-sm text-amber-950">
                <span>{animalNumber}{animalName ? ` — ${animalName}` : ""}</span>
                <button type="button" className="min-h-11 px-2 font-semibold underline" onClick={() => setVisibility(heatId, false)}>
                  Réafficher
                </button>
              </div>
            ))}
          </details>
        )}
      </div>
    </details>
  );
}
