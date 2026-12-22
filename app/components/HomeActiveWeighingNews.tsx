"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Scale } from "lucide-react";
import { FIELD_SESSION_STORAGE_KEY, parseStoredFieldSession } from "@/lib/field-weighing-session";

const timeFormat = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export default function HomeActiveWeighingNews({
  session,
}: {
  session: { id: string; startedAt: string; weightCount: number };
}) {
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const cached = parseStoredFieldSession(localStorage.getItem(FIELD_SESSION_STORAGE_KEY));
    if (cached.weighingSessionId === session.id && cached.status === "ACTIVE") {
      setPendingCount(cached.pendingWeights.length);
    }
  }, [session.id]);

  return (
    <div className="flex min-h-[4.75rem] items-center gap-3 px-3 py-2.5 text-[#193e33] sm:px-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e6f0e9]"><Scale size={18} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Pesée en cours</p>
        <p className="text-xs text-[#4d655b]">
          {session.weightCount} {session.weightCount === 1 ? "animal" : "animaux"} · depuis {timeFormat.format(new Date(session.startedAt))}
          {pendingCount > 0 ? ` · ${pendingCount} en attente de synchronisation` : ""}
        </p>
      </div>
      <Link href="/troupeau/pesee" className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-semibold hover:bg-[#edf1e8]">
        Reprendre <ChevronRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
