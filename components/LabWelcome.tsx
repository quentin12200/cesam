"use client";
import { useEffect, useRef, useState } from "react";

// Message animé « bac à sable » pour Céline, affiché une seule fois par
// appareil, et seulement sur la version LAB (voir EnvironmentBanner).
const STORAGE_KEY = "cesam-lab-bienvenue-celine";
const LEAVE_DURATION_MS = 300;

// Grains de sable projetés par la pelle : décalage horizontal, hauteur du saut, retard.
const GRAINS = [
  { dx: -46, peak: -46, delay: 0 },
  { dx: -30, peak: -60, delay: 0.06 },
  { dx: -14, peak: -52, delay: 0.12 },
  { dx: 12, peak: -58, delay: 0.04 },
  { dx: 26, peak: -42, delay: 0.1 },
  { dx: -58, peak: -34, delay: 0.16 },
];

export default function LabWelcome() {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "1") return;
    } catch {
      // Stockage indisponible (navigation privée) : on affiche quand même.
    }
    // Laisse d'abord passer l'écran d'ouverture « CESAM ouvre-toi ».
    let splashPending = true;
    try {
      splashPending = !sessionStorage.getItem("splashDone");
    } catch {
      splashPending = false;
    }
    const timer = setTimeout(() => setOpen(true), splashPending ? 3100 : 400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (open && !leaving) buttonRef.current?.focus();
  }, [open, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setOpen(false), LEAVE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  if (!open) return null;

  function close() {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Sans stockage, le message reviendra à la prochaine visite.
    }
    setLeaving(true);
  }

  return (
    <div
      className="cesam-lab-welcome-overlay print:hidden fixed inset-0 z-[80] flex items-center justify-center bg-blue-950/60 px-4"
      data-leaving={leaving ? "" : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
        // Un seul bouton : le focus reste dans la fenêtre.
        if (event.key === "Tab") {
          event.preventDefault();
          buttonRef.current?.focus();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cesam-lab-welcome-title"
        aria-describedby="cesam-lab-welcome-text"
        className="cesam-lab-welcome-card w-full max-w-sm overflow-hidden rounded-3xl bg-white text-center shadow-2xl"
      >
        <div className="bg-gradient-to-b from-sky-100 to-amber-50 px-6 pt-5">
          <span className="cesam-lab-welcome-rise inline-block rounded-full bg-blue-900 px-3 py-1 text-xs font-bold tracking-widest text-white">
            CESAM LAB
          </span>
          <SandboxScene />
        </div>

        <div className="space-y-3 px-6 pb-6 pt-4">
          <h2
            id="cesam-lab-welcome-title"
            className="cesam-lab-welcome-rise text-2xl font-black text-blue-950"
            style={{ "--delay": "0.35s" } as React.CSSProperties}
          >
            Coucou Céline&nbsp;!
          </h2>
          <p
            className="cesam-lab-welcome-rise text-lg font-semibold text-gray-900"
            style={{ "--delay": "0.5s" } as React.CSSProperties}
          >
            Ici, c&apos;est ton{" "}
            <span className="relative inline-block whitespace-nowrap">
              bac à sable
              <svg
                aria-hidden="true"
                viewBox="0 0 120 10"
                preserveAspectRatio="none"
                className="absolute -bottom-1.5 left-0 h-2.5 w-full overflow-visible"
              >
                <path
                  className="cesam-lab-welcome-underline"
                  d="M2 6 Q 30 1 60 5 T 118 4"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            CESAM.
          </p>
          <p
            id="cesam-lab-welcome-text"
            className="cesam-lab-welcome-rise text-sm leading-relaxed text-gray-700"
            style={{ "--delay": "0.65s" } as React.CSSProperties}
          >
            Tout ce que tu vois est une copie&nbsp;: ajoute, modifie, supprime,
            essaie tout ce que tu veux. Le vrai troupeau ne bouge pas.
          </p>
          <p
            className="cesam-lab-welcome-rise text-xs text-gray-500"
            style={{ "--delay": "0.8s" } as React.CSSProperties}
          >
            Le bandeau bleu «&nbsp;LAB&nbsp;» en haut de l&apos;écran te rappelle où tu es.
          </p>
          <button
            ref={buttonRef}
            type="button"
            onClick={close}
            className="cesam-lab-welcome-rise mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-900 px-4 text-base font-bold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
            style={{ "--delay": "0.95s" } as React.CSSProperties}
          >
            C&apos;est parti&nbsp;!
          </button>
        </div>
      </div>
    </div>
  );
}

function SandboxScene() {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 120" className="mx-auto mt-2 block h-32 w-auto">
      {/* Tas de sable */}
      <path d="M8 112 Q 100 36 192 112 Z" fill="#fcd98b" stroke="#e0a83a" strokeWidth="2" strokeLinejoin="round" />
      <rect x="0" y="108" width="200" height="12" rx="6" fill="#f6c768" />
      <g fill="#e0a83a" opacity="0.7">
        <circle cx="70" cy="92" r="1.6" />
        <circle cx="96" cy="80" r="1.4" />
        <circle cx="118" cy="98" r="1.6" />
        <circle cx="84" cy="102" r="1.3" />
        <circle cx="160" cy="104" r="1.4" />
      </g>

      {/* Seau */}
      <g className="cesam-lab-welcome-bucket">
        <path d="M35 70 Q 50 48 65 70" fill="none" stroke="#7f1d1d" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M34 73 L66 73 L61 107 L39 107 Z" fill="#ef4444" />
        <rect x="31" y="68" width="38" height="7" rx="3.5" fill="#dc2626" />
        <path d="M37 88 L63 88" stroke="#fecaca" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Grains projetés */}
      {GRAINS.map((grain, index) => (
        <circle
          key={index}
          className="cesam-lab-welcome-grain"
          cx="140"
          cy="86"
          r={index % 2 ? 2.2 : 2.8}
          fill={index % 2 ? "#e0a83a" : "#f6c768"}
          style={
            {
              "--dx": `${grain.dx}px`,
              "--peak": `${grain.peak}px`,
              "--delay": `${grain.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Pelle qui creuse */}
      <g className="cesam-lab-welcome-spade">
        <rect x="130" y="16" width="20" height="7" rx="3.5" fill="#1e3a8a" />
        <rect x="137" y="20" width="6" height="54" rx="3" fill="#1e3a8a" />
        <path d="M128 72 L152 72 L148 95 Q 140 104 132 95 Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
