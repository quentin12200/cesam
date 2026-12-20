"use client";

import { useEffect, useState } from "react";

// Clé du plan réel de Mes lieux de vie. Ne jamais lire un projet ou le plan de démonstration.
const livePlanStorageKey = "cesam-stabulation-real-v1";

type SavedPlan = {
  animals?: { id?: string; databaseId?: string; place?: string }[];
  buildings?: { id?: string; name?: string; zones?: { id?: string; kind?: string }[] }[];
};

export default function TerrainLieuVie({ nutrav, animalId, compact }: { nutrav: string; animalId: string; compact?: boolean }) {
  const [lieu, setLieu] = useState<string | null>(null);

  useEffect(() => {
    function refresh() {
      try {
        const plan = JSON.parse(localStorage.getItem(livePlanStorageKey) ?? "null") as SavedPlan | null;
        const place = plan?.animals?.find((animal) => animal.id === nutrav && animal.databaseId === animalId)?.place;
        const building = place ? plan?.buildings?.find((site) => site.id === place ||
          site.zones?.some((zone) => zone.id === place && (zone.kind === "case" || zone.kind === "veaux"))) : null;
        setLieu(typeof building?.name === "string" ? building.name.trim() || null : null);
      } catch {
        setLieu(null);
      }
    }

    function onStorage(event: StorageEvent) {
      if (event.key === livePlanStorageKey || event.key === null) refresh();
    }
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", refresh);
    };
  }, [nutrav, animalId]);

  if (compact) return lieu ? <div><dt>Lieu de vie</dt><dd>{lieu}</dd></div> : null;
  return <>{lieu ?? "-"}</>;
}

