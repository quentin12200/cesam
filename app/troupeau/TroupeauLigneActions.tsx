"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Plus } from "lucide-react";
import QuickActionsBar from "./[nutrav]/QuickActionsBar";

const LARGEUR = 320;
const HAUTEUR_ESTIMEE = 290;

/**
 * Actions rapides d'une ligne du tableau (ordinateur).
 * Le panneau passe par un portail : le tableau défile horizontalement et
 * couperait un menu positionné à l'intérieur.
 */
export default function TroupeauLigneActions({
  animal,
}: {
  animal: { id: string; nutrav: string; sexbov: string; statut: string; saillieDate: string | null };
}) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const boutonRef = useRef<HTMLButtonElement>(null);
  const panneauRef = useRef<HTMLDivElement>(null);
  const fiche = `/troupeau/${encodeURIComponent(animal.nutrav)}`;

  function basculer() {
    if (position || !boutonRef.current) {
      setPosition(null);
      return;
    }
    const rect = boutonRef.current.getBoundingClientRect();
    const gauche = Math.max(8, Math.min(rect.right - LARGEUR, window.innerWidth - LARGEUR - 8));
    // Pas la place en dessous : le panneau s'ouvre au-dessus du bouton.
    const auDessus = rect.bottom + HAUTEUR_ESTIMEE > window.innerHeight && rect.top > HAUTEUR_ESTIMEE;
    const haut = auDessus ? rect.top - HAUTEUR_ESTIMEE - 6 : rect.bottom + 6;
    setPosition({ top: haut + window.scrollY, left: gauche + window.scrollX });
  }

  useEffect(() => {
    if (!position) return;
    const fermerDehors = (event: PointerEvent) => {
      const cible = event.target as Node;
      if (panneauRef.current?.contains(cible) || boutonRef.current?.contains(cible)) return;
      setPosition(null);
    };
    const fermerEchap = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPosition(null);
    };
    document.addEventListener("pointerdown", fermerDehors);
    document.addEventListener("keydown", fermerEchap);
    return () => {
      document.removeEventListener("pointerdown", fermerDehors);
      document.removeEventListener("keydown", fermerEchap);
    };
  }, [position]);

  return (
    <>
      <button
        ref={boutonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={Boolean(position)}
        aria-label={`Actions rapides pour ${animal.nutrav}`}
        title="Chaleur, saillie, écho, vêlage, soin, pesée…"
        onClick={basculer}
        className={`inline-flex min-h-8 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-semibold shadow-sm transition ${
          position ? "bg-ocre-400 text-ocre-900" : "bg-ocre-500 text-ocre-900 hover:bg-ocre-400"
        }`}
      >
        <Plus size={13} strokeWidth={2.5} />
        Noter
      </button>

      {position && createPortal(
        <div
          ref={panneauRef}
          role="dialog"
          aria-label={`Actions rapides pour ${animal.nutrav}`}
          style={{ position: "absolute", top: position.top, left: position.left, width: LARGEUR }}
          className="cesam-sheet-overlay z-[45] rounded-2xl border border-gray-200 bg-white p-3 text-left shadow-xl"
        >
          <p className="mb-2 text-xs font-semibold text-gray-500">
            Noter pour <span className="font-mono font-bold text-green-800">{animal.nutrav}</span>
          </p>
          <QuickActionsBar
            animalId={animal.id}
            nutrav={animal.nutrav}
            isFemelle={animal.sexbov === "F"}
            isActif={animal.statut === "ACTIF"}
            inlineActions
            saillieDate={animal.saillieDate}
            className="p-0"
          />
          <div className="mt-2 grid grid-cols-2 gap-1 border-t border-gray-100 pt-2 text-center text-xs font-semibold">
            <Link href={fiche} className="flex min-h-9 items-center justify-center rounded-lg text-green-800 hover:bg-green-50">Ouvrir la fiche</Link>
            <Link href={`${fiche}?edit=1`} className="flex min-h-9 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-50">Modifier la fiche</Link>
            <Link href={`${fiche}/arbre?edit=pere`} className="flex min-h-9 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-50">Modifier le père</Link>
            <Link href={`${fiche}/arbre`} className="flex min-h-9 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-50">Généalogie</Link>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
