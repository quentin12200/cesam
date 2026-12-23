"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Plus } from "lucide-react";
import { useActionRapide } from "@/app/components/AccueilQuickActions";
import { ACTION_VISUALS } from "@/components/action-visuals";
import { UltrasoundIcon } from "@/components/CesamActionIcons";
import FanQuickActions, { type FanAction } from "@/components/FanQuickActions";
import { useOriginNavigation } from "@/lib/use-origin-navigation";

const ACTIONS = {
  velage: { href: "/velage?nouveau=1", label: "Vêlage", icon: ACTION_VISUALS.velage.icon, colors: "bg-rose-100 text-rose-900" },
  saillie: { action: "saillie", label: "Saillie / IA", icon: ACTION_VISUALS.saillieIA.icon, colors: "bg-fuchsia-100 text-fuchsia-900" },
  chaleur: { action: "chaleur", label: "Chaleur", icon: ACTION_VISUALS.chaleur.icon, colors: "bg-orange-100 text-orange-900" },
  echo: { href: "/reproduction?filtre=JAUNE&action=echos", label: "Échos à faire", icon: UltrasoundIcon, colors: "bg-amber-100 text-amber-900" },
  evenement: { action: "evenement", label: "Événement", icon: ACTION_VISUALS.evenementSanitaire.icon, colors: "bg-sky-100 text-sky-900" },
} satisfies Record<string, FanAction>;

const ORDRE_MOBILE = ["chaleur", "saillie", "velage", "evenement", "echo"] as const;
const RACCOURCIS_SECONDAIRES = [
  { href: "/ordonnances/coller", label: "Coller une ordonnance", icon: FileText, colors: "bg-teal-100 text-teal-900" },
] satisfies FanAction[];
const ECRAN_LARGE = "(min-width: 48rem)";

export default function GlobalQuickActions() {
  const pathname = usePathname();
  const { hrefWithOrigin } = useOriginNavigation();
  const { ouvrir, picker } = useActionRapide();
  const anchor = useRef<HTMLButtonElement>(null);
  const [disposition, setDisposition] = useState<"colonne" | "eventail" | null>(null);
  const [echoBadge, setEchoBadge] = useState<number | "…" | "—">("…");
  const fermer = useCallback(() => setDisposition(null), []);

  useEffect(() => {
    const format = window.matchMedia(ECRAN_LARGE);
    format.addEventListener("change", fermer);
    return () => format.removeEventListener("change", fermer);
  }, [fermer]);
  useEffect(fermer, [fermer, pathname]);

  useEffect(() => {
    if (!disposition) return;
    const controller = new AbortController();
    fetch("/api/reproduction?resume=echos", {cache:"no-store", signal:controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error("Compteur indisponible");
        const data = await response.json();
        if (!Number.isSafeInteger(data.count) || data.count < 0) throw new Error("Compteur invalide");
        if (!controller.signal.aborted) setEchoBadge(data.count);
      }).catch(() => { if (!controller.signal.aborted) setEchoBadge("—"); });
    return () => controller.abort();
  }, [disposition]);
  const actions = (disposition === "colonne" ? Object.values(ACTIONS) : ORDRE_MOBILE.map((id) => ACTIONS[id])).map((item) => {
    if (!("href" in item)) return item;
    return { ...item, href: hrefWithOrigin(item.href), ...(item === ACTIONS.echo ? { badge: echoBadge } : {}) };
  });
  const raccourcisSecondaires = RACCOURCIS_SECONDAIRES
    .filter(({ href }) => href !== pathname)
    .map((item) => ({ ...item, href: hrefWithOrigin(item.href) }));

  return (
    <>
      <button ref={anchor} type="button" aria-label="Ouvrir les actions rapides" title="Noter une action"
        aria-haspopup="dialog" aria-expanded={disposition !== null}
        aria-controls={disposition ? "cesam-fan-actions" : undefined}
        onClick={() => { setEchoBadge("…"); setDisposition(window.matchMedia(ECRAN_LARGE).matches ? "colonne" : "eventail"); }}
        className="print:hidden fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex size-14 -translate-x-1/2 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-lg ring-4 ring-white hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-800 md:bottom-6 md:right-6 md:left-auto md:translate-x-0">
        <Plus size={28} aria-hidden="true" />
      </button>
      {disposition && anchor.current && (
        <FanQuickActions anchor={anchor.current} corner={disposition === "colonne"} actions={actions}
          raccourcisSecondaires={raccourcisSecondaires} onClose={fermer} onAction={ouvrir} />
      )}
      {picker}
    </>
  );
}
