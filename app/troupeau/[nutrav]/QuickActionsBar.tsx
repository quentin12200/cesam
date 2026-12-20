"use client";

import { HeatIcon, BreedingIcon, UltrasoundIcon, WeighingIcon } from "@/components/CesamActionIcons";
import CalvingIcon from "@/components/CalvingIcon";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import { useReproductionModal } from "@/app/components/ReproductionModalProvider";
import EchoModal from "./EchoModal";

interface Props {
  animalId: string;
  nutrav: string;
  isFemelle: boolean;
  isActif: boolean;
  saillieId?: string | null;
  saillieDate?: string | null;
  testReproEnabled?: boolean;
  className?: string;
  inlineActions?: boolean;
}


export default function QuickActionsBar({
  animalId,
  nutrav,
  isFemelle,
  isActif,
  saillieId,
  saillieDate,
  testReproEnabled = false,
  className,
  inlineActions = false,
}: Props) {
  const router = useRouter();
  const { hrefWithOrigin } = useOriginNavigation();
  const { openReproductionModal } = useReproductionModal();
  const [echoOpen, setEchoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeMenu(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) { if (event.key === "Escape") setMenuOpen(false); }
    document.addEventListener("pointerdown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("pointerdown", closeMenu); document.removeEventListener("keydown", closeOnEscape); };
  }, []);

  function openReproduction(action: "chaleur" | "saillie") {
    setMenuOpen(false);
    openReproductionModal({
      action,
      animals: [{ id: animalId, nutrav }],
      simulationAware: testReproEnabled,
    });
  }

  const actionClass = "flex min-h-12 min-w-0 flex-wrap items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-center text-xs font-semibold leading-tight";
  const actions = (
    <div className={isFemelle ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"} aria-label={`Actions individuelles pour ${nutrav}`}>
      {isFemelle && (
        <>
          <button type="button" onClick={() => openReproduction("saillie")} className={`${actionClass} bg-fuchsia-50 text-fuchsia-800`}><BreedingIcon />Saillie / IA</button>
          <button type="button" onClick={() => { setMenuOpen(false); setEchoOpen(true); }} className={`${actionClass} bg-amber-50 text-amber-800`}><UltrasoundIcon />Écho</button>
          <button type="button" onClick={() => openReproduction("chaleur")} className={`${actionClass} bg-pink-50 text-pink-800`}><HeatIcon />Chaleur</button>
          <button type="button" onClick={() => router.push(hrefWithOrigin(`/velage?nouveau=1&mere=${encodeURIComponent(nutrav)}`))} className={`${actionClass} flex-wrap gap-1 bg-emerald-50 text-emerald-800`}><CalvingIcon size={40} />Vêlage</button>
        </>
      )}
      <button type="button" onClick={() => router.push(hrefWithOrigin(`/sanitaire/nouvel-evenement?animal=${encodeURIComponent(nutrav)}`))} className={`${actionClass} bg-blue-50 text-blue-800`}>Événement</button>
      <button type="button" onClick={() => router.push(hrefWithOrigin(`/troupeau/pesee?animal=${encodeURIComponent(nutrav)}`))} className={`${actionClass} bg-slate-100 text-slate-800`}><WeighingIcon />Pesée</button>
    </div>
  );

  return (
    <>
      {isActif && (
        <div ref={menuRef} className={`relative ${className ?? "px-3 pt-2 pb-0.5"}`}>
          {inlineActions ? actions : (
            <>
              <button type="button" onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen} aria-controls={`animal-actions-${nutrav}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-800">
                <Plus size={19} /> Actions
              </button>
              {menuOpen && (
                <div id={`animal-actions-${nutrav}`} role="group" aria-label="Actions rapides" className="absolute left-0 top-full z-30 mt-1 w-[min(19rem,calc(100vw-3rem))] rounded-xl border border-gray-200 bg-white p-2 shadow-xl">
                  {actions}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {echoOpen && (
        <EchoModal
          nutrav={nutrav}
          saillieId={saillieId}
          saillieDate={saillieDate}
          onClose={() => setEchoOpen(false)}
          onDone={() => {
            setEchoOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
