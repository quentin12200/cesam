"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PatteSelector from "@/components/PatteSelector";
import type { PatteParage } from "@/lib/parage";
import { Plus, X } from "lucide-react";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import { useReproductionModal } from "@/app/components/ReproductionModalProvider";
import EchoModal from "./EchoModal";

const pictos = {
  chaleur: ["#ffe1d8","#aa3626","M5 15C-1 6 9 2 14 8c5-6 15-2 9 7l-9 9-6-6 M2 14h7l2-4 4 8 2-4h5"],
  saillie: ["#efe4ff","#6836a2","M15 12C10 8 20 0 23 5S19 16 15 12C8 12 16 22 9 23c-3 .5-5-2-5-4 M5 5v5M2.5 7.5h5"],
  echo: ["#d9eeff","#205e97","M11 5q3-2 6 0v5h-6z M14 4V2h7M10 10h8M11 13l-7 8q10 7 20 0l-7-8 M11 16q3 2 6 0M9 19q5 3 10 0"],
  velage: ["#e6f4bd","#3a631e","M7 9Q1 5 2 9q1 5 5 4M21 9q6-4 5 0-1 5-5 4M7 18V10q0-5 7-5t7 5v8 M10 5 8 2m10 3 2-3M10 12v1m8-1v1 M10 16h8a4.5 4.5 0 0 1 0 9h-8a4.5 4.5 0 0 1 0-9z M11 20v1m6-1v1"],
  evenement: ["#d1f6ef","#096756","M9 5H7q-2 0-2 2v16q0 2 2 2h14q2 0 2-2V7q0-2-2-2h-2 M9 3h10v5H9z M14 12v9m-4.5-4.5h9"],
  parage: ["#ffedcd","#925108","M12 4C8 6 3 12 4 18c.6 3 6 3 8 0Z M16 4c4 2 9 8 8 14-.6 3-6 3-8 0Z M6 23l3 1m13-1-3 1"],
  pesee: ["#d4f7ed","#086552","M8 3h12q5 0 5 5v12q0 5-5 5H8q-5 0-5-5V8q0-5 5-5z M7 9q7-5 14 0l-3 6h-8Z M14 15l3-5M8 20h12"],
} as const;

function Picto({nom}: {nom:keyof typeof pictos}) {
  const [backgroundColor,color,d] = pictos[nom];
  return <span aria-hidden="true" style={{backgroundColor,color}} className="grid size-9 sm:size-10 shrink-0 place-items-center rounded-[14px]">
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>
  </span>;
}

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
      className={`flex min-h-14 items-center min-w-0 gap-1.5 sm:gap-2.5 rounded-2xl px-2 py-2 text-left text-xs sm:text-sm [overflow-wrap:anywhere] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-lime-200 ${actif ? "bg-lime-200 text-emerald-950" : "bg-white/10 text-white hover:bg-white/20"}`}>
      <Picto nom={icon}/>{label}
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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tuile("Chaleur", "chaleur", () => openReproduction("chaleur"))}
              {tuile("Saillie / IA", "saillie", () => openReproduction("saillie"))}
              {tuile("Échographie", "echo", () => setEchoOpen(true))}
              {!terrain.velageVisible && tuile("Vêlage", "velage", () => router.push(hrefWithOrigin("/velage?nouveau=1&mere="+encodeURIComponent(nutrav))))}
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
