import { Pin } from "lucide-react";
import Link from "next/link";
import type { getRappelsVelage } from "@/lib/gestation-calendar";

export default function RappelsVelage({ rappels }: { rappels: Awaited<ReturnType<typeof getRappelsVelage>> }) {
  if (!rappels.length) return null;

  return (
    <section aria-label="Rappels avant vêlage" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <Pin size={16} aria-hidden="true" /> Rappels avant vêlage
      </h3>
      <ul className="mt-1 divide-y divide-amber-200">
        {rappels.map(({ id, nutrav, nobovi, jours, texte }) => (
          <li key={id}>
            <Link href={`/troupeau/${encodeURIComponent(nutrav)}`} className="block rounded-md px-2 py-2 hover:bg-amber-100">
              <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-bold">{nutrav}{nobovi && ` · ${nobovi}`}</span>
                <span className="text-xs font-medium">
                  {jours < 0 ? "Terme dépassé" : jours === 0 ? "Terme aujourd’hui" : `Terme dans ${jours} ${jours === 1 ? "jour" : "jours"}`}
                </span>
              </span>
              <span className="block whitespace-pre-wrap [overflow-wrap:anywhere] text-sm">{texte}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
