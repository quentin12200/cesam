"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ComponentType } from "react";
import { X } from "lucide-react";
import type { ActionRapide } from "@/app/components/AccueilQuickActions";
import styles from "./FanQuickActions.module.css";

type BaseAction = { label: string; icon: ComponentType<{ size?: number }>; colors: string; badge?: number | "…" | "—" };
export type FanAction = BaseAction & ({ action: ActionRapide } | { href: string });
const fanSpread = [
  [-0.96, 0.31], [-0.66, 0.79], [0, 1], [0.66, 0.79], [0.96, 0.31],
] as const;

export default function FanQuickActions({ anchor, corner = false, actions, raccourcisSecondaires = [], onClose, onAction }: {
  anchor: HTMLElement;
  corner?: boolean;
  actions: readonly FanAction[];
  raccourcisSecondaires?: readonly FanAction[];
  onClose: () => void;
  onAction: (action: ActionRapide) => void;
}) {
  const aRaccourci = raccourcisSecondaires.length > 0;
  const panel = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<{ x: number; y: number; radius: number; sign: number } | null>(null);

  useLayoutEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    function measure() {
      const rect = anchor.getBoundingClientRect();
      if (rect.width === 0) { onClose(); return; }
      const width = document.documentElement.clientWidth;
      const y = rect.top + rect.height / 2;
      const sign = y > window.innerHeight / 2 ? -1 : 1;
      const verticalRoom = sign < 0 ? y : window.innerHeight - y;
      const radius = Math.max(56, Math.min(163, (width - 72) / 2, !corner && aRaccourci ? verticalRoom - 118 : 163));
      const edge = radius + 36;
      const center = rect.left + rect.width / 2;
      const x = corner ? center : Math.max(edge, Math.min(width - edge, center));
      setPlace({ x, y, radius, sign });
    }
    measure();
    dialog.showModal();
    closeButton.current?.focus({ preventScroll: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      if (dialog.open) dialog.close();
    };
  }, [anchor, corner, onClose, aRaccourci]);

  function badge(item: FanAction) {
    return item.badge === undefined ? null : <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-amber-900 px-1.5 py-0.5 text-center text-xs font-extrabold leading-tight text-white ring-2 ring-white">{item.badge}</span>;
  }
  function control(item: FanAction, className: string, content: React.ReactNode) {
    const ariaLabel = item.badge === undefined ? undefined : item.label + " : " + (item.badge === "…" ? "chargement" : item.badge === "—" ? "nombre indisponible" : item.badge);
    return "action" in item
      ? <button type="button" aria-label={ariaLabel} className={className} onClick={() => { onClose(); onAction(item.action); }}>{content}</button>
      : <Link href={item.href} aria-label={ariaLabel} className={className} onClick={onClose}>{content}</Link>;
  }

  return (
    <dialog
      ref={panel}
      id="cesam-fan-actions"
      aria-label="Actions rapides à noter"
      className={styles.overlay}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      {place && corner && (
        <ul aria-label="Raccourcis" className={`${styles.column} absolute flex w-48 flex-col gap-2 overflow-auto px-1 py-1`}
          style={{ right: `calc(100% - ${place.x + 32}px)`, bottom: `calc(100% - ${place.y - 40}px)`, maxHeight: Math.max(72, place.y - 52) }}>
          {[...actions, ...raccourcisSecondaires].map(item => (
            <li key={item.label}>
              {control(item, "flex min-h-12 w-full items-center justify-between gap-2 rounded-full bg-white py-1 pl-4 pr-1 text-left text-sm font-bold text-green-950 shadow-sm hover:bg-green-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-800", <>
                <span>{item.label}</span>
                <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${item.colors}`}><item.icon size={20} />{badge(item)}</span>
              </>)}
            </li>
          ))}
        </ul>
      )}
      {place && !corner && actions.map((item, index) => {
        const [u, v] = fanSpread[index];
        const dx = place.radius * u;
        const dy = place.radius * place.sign * v;
        const coords = {
          left: place.x + dx, top: place.y + dy,
          "--fan-x": `${dx}px`, "--fan-y": `${dy}px`,
        } as CSSProperties;
        const content = <>
          <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-md ring-1 ring-black/5 ${item.colors}`}>
            <item.icon size={23} />{badge(item)}
          </span>
          <span className="whitespace-nowrap rounded-full bg-white px-1.5 py-0.5 text-[11px] font-bold leading-tight text-green-950 shadow-sm">
            {item.label}
          </span>
        </>;
        const cls = `${styles.bubble} flex min-h-16 w-[68px] touch-manipulation flex-col items-center justify-center gap-1 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`;
        return <div key={item.label} style={coords} className={styles.spot}>
          {control(item, cls, content)}
        </div>;
      })}
      {place && !corner && aRaccourci && (
        <div className={`${styles.spot} flex items-start justify-center gap-3`} style={{ left: place.x, top: place.y + place.sign * (place.radius + 84) }}>
          {raccourcisSecondaires.map(item => <div key={item.label}>
          {control(item, "flex min-h-[72px] min-w-[72px] touch-manipulation flex-col items-center justify-center gap-1 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white", <>
            <span className={`grid h-12 w-12 place-items-center rounded-full shadow-md ring-1 ring-black/5 ${item.colors}`}><item.icon size={23} /></span>
            <span className="whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11px] font-bold leading-tight text-green-950 shadow-sm">
              {item.label}
            </span>
          </>)}
          </div>)}
        </div>
      )}
      <button
        ref={closeButton}
        type="button"
        aria-label="Fermer les actions rapides"
        onClick={onClose}
        style={place ? { left: place.x, top: place.y } : undefined}
        className={`${styles.spot} flex h-14 w-14 touch-manipulation items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-lg ring-4 ring-white`}
      ><X size={28} aria-hidden="true" /></button>
    </dialog>
  );
}
