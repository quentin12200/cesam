"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PatteSelector from "@/components/PatteSelector";
import type { PatteParage } from "@/lib/parage";
import { Plus, X, Flame, Dna, Weight, ClipboardPlus } from "lucide-react";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import { useReproductionModal } from "@/app/components/ReproductionModalProvider";
import EchoModal from "./EchoModal";

const pictos = {
  chaleur: <Flame />,
  saillie: <Dna />,
  echo: <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2.5"/><path d="M12 17v4m-4 0h8M6 10h3l2-4 2.5 8 2-4H18"/></svg>,
  velage: <svg viewBox="0 0 24 24"><path d="M6 8C1 4 0 10 6 11m12-3c5-4 6 2 0 3M6 16V9c0-6 12-6 12 0v7M9 10v1m6-1v1"/><rect x="5" y="14" width="14" height="7" rx="3.5"/><path d="M9 17v1m6-1v1"/></svg>,
  evenement: <ClipboardPlus />,
  parage: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor" fillOpacity=".22">
        <path d="M10.5 3.2C10.5 1.9 9.5 1.6 8.5 2.5 5 5.6 2 11.5 2 16.4 2 20 4.1 21.7 7.3 21.2 9.3 20.9 10 19.6 10 17Z"/>
        <path d="M13.5 3.2C13.5 1.9 14.5 1.6 15.5 2.5 19 5.6 22 11.5 22 16.4 22 20 19.9 21.7 16.7 21.2 14.7 20.9 14 19.6 14 17Z"/>
      </g>
    </svg>
  ),
  pesee: <Weight />,
};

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
  terrain?: { evenementVisible: boolean; velageVisible: boolean; jour: string; parageEnCours: boolean };
  planifierAction?: (date: string) => Promise<string>;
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
  inlineActions = false, terrain,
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

  const [parageOuvert, setParageOuvert] = useState(false);
  const [pattes, setPattes] = useState<PatteParage[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [retour, setRetour] = useState("");
  const [parageAjoute, setParageAjoute] = useState(false);
  function basculerParage() {
    setRetour("");
    setParageOuvert(!parageOuvert);
  }
  async function enregistrer() {
    if (busy || !parageOuvert) return;
    setBusy(true);
    setRetour("");
    try {
        const res = await fetch("/api/parages", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({animalIds:[animalId], motif:"PARAGE", pattes, note}),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Ajout impossible.");
        setParageAjoute(true);
        setRetour(nutrav + " ajoutée à la liste de parage.");
        setPattes([]); setNote("");
      setParageOuvert(false);
      router.refresh();
    } catch (e) {setRetour(e instanceof Error ? e.message : "Enregistrement impossible.");}
    finally {setBusy(false);}
  }
  function tuile(label: string, icon: keyof typeof pictos, onClick: () => void, actif = false) {
    return <button type="button" disabled={busy} onClick={onClick}
      className={`group flex flex-auto items-center justify-center gap-2 rounded-xl px-3 py-2 transition-colors focus-visible:ring-2 focus-visible:ring-lime-200 ${icon === "velage" ? "basis-full min-h-14 bg-[#edfa83] text-base font-bold text-emerald-950 hover:bg-lime-100" : actif ? "min-h-11 text-sm font-medium bg-lime-200 text-emerald-950" : "min-h-11 text-sm font-medium bg-white/[0.065] text-white hover:bg-white/15"}`}>
      <span aria-hidden="true" className={`shrink-0 ${icon === "velage" ? "[&>svg]:size-7" : "[&>svg]:size-5"} [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-[1.7] [&>svg]:[stroke-linecap:round] [&>svg]:[stroke-linejoin:round] ${actif || icon === "velage" ? "text-emerald-950" : "text-lime-200"}`}>{pictos[icon]}</span>{label}
    </button>;
  }
  const dejaParage = parageAjoute || terrain?.parageEnCours;
  const actionClass = "flex min-h-12 min-w-0 items-center justify-center rounded-lg px-1.5 py-2 text-center text-xs font-semibold leading-tight";
  const actions = (
    <div className={isFemelle ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"} aria-label={`Actions individuelles pour ${nutrav}`}>
      {isFemelle && (
        <>
          <button type="button" onClick={() => openReproduction("saillie")} className={`${actionClass} bg-fuchsia-50 text-fuchsia-800`}>Saillie / IA</button>
          <button type="button" onClick={() => { setMenuOpen(false); setEchoOpen(true); }} className={`${actionClass} bg-amber-50 text-amber-800`}>Écho</button>
          <button type="button" onClick={() => openReproduction("chaleur")} className={`${actionClass} bg-pink-50 text-pink-800`}>Chaleur</button>
          <button type="button" onClick={() => router.push(hrefWithOrigin(`/velage?nouveau=1&mere=${encodeURIComponent(nutrav)}`))} className={`${actionClass} bg-emerald-50 text-emerald-800`}>Vêlage</button>
        </>
      )}
      <button type="button" onClick={() => router.push(hrefWithOrigin(`/sanitaire/nouvel-evenement?animal=${encodeURIComponent(nutrav)}`))} className={`${actionClass} bg-blue-50 text-blue-800`}>Événement</button>
      <button type="button" onClick={() => router.push(hrefWithOrigin(`/troupeau/pesee?animal=${encodeURIComponent(nutrav)}`))} className={`${actionClass} bg-slate-100 text-slate-800`}>Pesée</button>
    </div>
  );

  return (
    <>
      {isActif && (
        <div ref={menuRef} className={`relative ${className ?? "px-3 pt-2 pb-0.5"}`}>
          {terrain ? <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {isFemelle && <>
              {!terrain.velageVisible && tuile("Vêlage", "velage", () => router.push(hrefWithOrigin("/velage?nouveau=1&mere="+encodeURIComponent(nutrav))))}
              {tuile("Chaleur", "chaleur", () => openReproduction("chaleur"))}
              {tuile("Saillie / IA", "saillie", () => openReproduction("saillie"))}
              {tuile("Échographie", "echo", () => setEchoOpen(true))}
              </>}
              {!terrain.evenementVisible && tuile("Événement", "evenement", () => router.push(hrefWithOrigin("/sanitaire/nouvel-evenement?animal="+encodeURIComponent(nutrav))))}
              {tuile(dejaParage ? "Voir le parage" : "Parage", "parage", () => dejaParage ? router.push("/parage") : basculerParage(), parageOuvert)}
              {tuile("Peser", "pesee", () => router.push(hrefWithOrigin("/troupeau/pesee?animal="+encodeURIComponent(nutrav))))}
            </div>
            {parageOuvert && <div className="rounded-2xl bg-white p-3 text-sm text-emerald-950">
              <div className="flex items-center justify-between"><strong>Ajouter au parage · {nutrav}</strong>
                <button type="button" disabled={busy} aria-label="Fermer la saisie" className="p-2" onClick={()=>{setParageOuvert(false);setRetour("");}}><X size={18}/></button>
              </div>
                <p className="mb-2">Pattes concernées</p>
                <PatteSelector value={pattes} onChange={setPattes}/>
                <input aria-label="Note pour le pareur" placeholder="Note pour le pareur (facultatif)" className="mt-2 w-full rounded-xl border p-2" value={note} onChange={e=>setNote(e.target.value)}/>
              <button type="button" disabled={busy || !pattes.length} onClick={enregistrer} className="mt-3 min-h-11 w-full rounded-xl bg-emerald-900 px-3 font-semibold text-white disabled:opacity-40">{busy ? "Enregistrement…" : "Ajouter à la liste de parage"}</button>
            </div>}
            {retour && <p role="status" className="rounded-xl bg-white px-3 py-2 text-sm text-emerald-950">{retour}{!parageOuvert && <a className="ml-2 underline" href="/parage">Ouvrir</a>}</p>}
          </div> : inlineActions ? actions : (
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