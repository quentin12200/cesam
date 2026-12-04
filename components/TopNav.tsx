"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Baby,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Euro,
  FileText,
  HeartHandshake,
  HeartPulse,
  LayoutGrid,
  LogOut,
  Network,
  Pill,
  Plus,
  Scale,
  Settings,
  Stethoscope,
  Sun,
  Syringe,
  Tags,
  Users,
  X,
} from "lucide-react";
import BullHeadIcon from "@/components/BullHeadIcon";
import HoofPrintIcon from "@/components/HoofPrintIcon";
import { ACTION_VISUALS } from "@/components/action-visuals";
import { useActionRapide, type ActionRapide } from "@/app/components/AccueilQuickActions";

// Menu principal CESAM.
// Téléphone : barre en bas de l'écran, à portée de pouce, avec « Noter » au centre.
// Ordinateur : même menu, en ligne dans l'en-tête vert.
// Quatre destinations du quotidien ; tout le reste est rangé dans « Plus ».

type Icon = ComponentType<{ size?: number; className?: string }>;
type Destination = { href: string; label: string; icon: Icon; paths: string[] };

const JOURNEE: Destination = { href: "/", label: "Ma journée", icon: Sun, paths: [] };
const TROUPEAU: Destination = {
  href: "/troupeau",
  label: "Troupeau",
  icon: BullHeadIcon,
  paths: ["/troupeau", "/reproduction", "/velage", "/taureaux", "/parage"],
};
const SANTE: Destination = {
  href: "/sanitaire",
  label: "Santé",
  icon: Stethoscope,
  paths: ["/sanitaire", "/pharmacie", "/ordonnances"],
};
const PLUS_PATHS = ["/finances", "/config", "/soutien"];

type NoterAction =
  | { kind: "animal"; action: ActionRapide; label: string; hint: string; icon: Icon; className: string }
  | { kind: "lien"; href: string; label: string; hint: string; icon: Icon; className: string };

const NOTER_ACTIONS: NoterAction[] = [
  { kind: "lien", href: "/finances?nouvelle=choix", label: "Une sortie", hint: "Vente ou mortalité", icon: LogOut, className: "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100" },
  { kind: "animal", action: "chaleur", label: "Une chaleur", hint: "Vache vue en chaleur", icon: ACTION_VISUALS.chaleur.icon, className: ACTION_VISUALS.chaleur.className },
  { kind: "animal", action: "saillie", label: "Une saillie ou IA", hint: "Taureau ou insémination", icon: ACTION_VISUALS.saillieIA.icon, className: ACTION_VISUALS.saillieIA.className },
  { kind: "animal", action: "evenement", label: "Un soin ou un souci", hint: "Traitement, boiterie, observation", icon: ACTION_VISUALS.evenementSanitaire.icon, className: ACTION_VISUALS.evenementSanitaire.className },
  { kind: "lien", href: "/velage?nouveau=1", label: "Un vêlage", hint: "Naissance d'un veau", icon: Baby, className: "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100" },
  { kind: "lien", href: "/troupeau/pesee", label: "Une pesée", hint: "Séance de pesée", icon: Scale, className: "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100" },
  { kind: "lien", href: "/troupeau/identification", label: "Un bouclage", hint: "Veaux à identifier", icon: Tags, className: "border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100" },
  { kind: "lien", href: "/parage", label: "Un parage", hint: "Soin des pieds", icon: HoofPrintIcon, className: "border-green-300 bg-green-50 text-green-800 hover:bg-green-100" },
];

const PLUS_GROUPS: { title: string; links: { href: string; label: string; icon: Icon }[] }[] = [
  {
    title: "Troupeau",
    links: [
      { href: "/troupeau", label: "Tous les animaux", icon: Users },
      { href: "/reproduction", label: "Reproduction", icon: HeartPulse },
      { href: "/reproduction/calendrier", label: "Calendrier des gestations", icon: CalendarDays },
      { href: "/velage", label: "Vêlages", icon: Baby },
      { href: "/troupeau/identification", label: "Identification", icon: Tags },
      { href: "/troupeau/pesee", label: "Pesées", icon: Scale },
      { href: "/troupeau/sevrage", label: "Sevrage et tarissement", icon: CalendarDays },
      { href: "/parage", label: "Parage", icon: HoofPrintIcon },
      { href: "/taureaux", label: "Taureaux", icon: BullHeadIcon },
      { href: "/troupeau/genealogie", label: "Généalogie", icon: Network },
    ],
  },
  {
    title: "Santé",
    links: [
      { href: "/sanitaire", label: "Suivi sanitaire", icon: Stethoscope },
      { href: "/sanitaire/vaccins", label: "Tableau vaccinal", icon: Syringe },
      { href: "/pharmacie", label: "Pharmacie", icon: Pill },
      { href: "/ordonnances", label: "Ordonnances", icon: FileText },
      { href: "/sanitaire/carnet", label: "Carnet sanitaire", icon: BookOpen },
    ],
  },
  {
    title: "Gestion",
    links: [
      { href: "/finances", label: "Finances", icon: Euro },
      { href: "/config", label: "Paramètres", icon: Settings },
      { href: "/soutien", label: "Soutien et ressources", icon: HeartHandshake },
    ],
  },
];

function isActive(pathname: string, destination: Destination) {
  if (destination.href === "/") return pathname === "/";
  return destination.paths.some((path) => pathname.startsWith(path));
}

const itemClass =
  "relative flex min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors md:min-h-11 md:flex-none md:flex-row md:gap-2 md:rounded-lg md:px-4 md:py-2 md:text-sm";

function itemState(active: boolean) {
  return active
    ? "text-green-800 md:bg-white md:text-green-800"
    : "text-gray-500 hover:text-green-800 md:text-green-50 md:hover:bg-green-600/60 md:hover:text-white";
}

function IconBubble({ icon: Icon, active }: { icon: Icon; active: boolean }) {
  return (
    <span className={`flex h-8 w-14 items-center justify-center rounded-full md:h-auto md:w-auto ${active ? "bg-green-100 md:bg-transparent" : ""}`}>
      <Icon size={22} />
    </span>
  );
}

export default function TopNav() {
  const pathname = usePathname();
  const [sheet, setSheet] = useState<"noter" | "plus" | null>(null);
  const { ouvrir, picker } = useActionRapide();
  const [mounted, setMounted] = useState(false);

  const fermer = useCallback(() => setSheet(null), []);

  useEffect(() => setMounted(true), []);
  // Changer de page referme les panneaux.
  useEffect(() => setSheet(null), [pathname]);

  const plusActive = PLUS_PATHS.some((path) => pathname.startsWith(path));

  return (
    <>
      <nav
        aria-label="Menu principal"
        className="print:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] md:static md:z-auto md:border-green-600/40 md:bg-transparent md:pb-0 md:shadow-none"
      >
        <div className="mx-auto flex max-w-xl items-stretch px-1 md:max-w-none md:gap-1 md:px-3 md:py-1.5">
          {[JOURNEE, TROUPEAU].map((destination) => {
            const active = isActive(pathname, destination);
            return (
              <Link
                key={destination.href}
                href={destination.href}
                aria-current={active ? "page" : undefined}
                className={`${itemClass} ${itemState(active)}`}
              >
                <IconBubble icon={destination.icon} active={active} />
                <span>{destination.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={sheet === "noter"}
            onClick={() => setSheet("noter")}
            className={`${itemClass} text-green-800 md:bg-ocre-500 md:text-ocre-900 md:hover:bg-ocre-400`}
          >
            <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-ocre-500 text-ocre-900 shadow-lg ring-4 ring-white md:mt-0 md:h-auto md:w-auto md:bg-transparent md:text-ocre-900 md:shadow-none md:ring-0">
              <Plus size={28} className="md:hidden" />
              <Plus size={20} className="hidden md:block" />
            </span>
            <span>Noter</span>
          </button>

          {(() => {
            const active = isActive(pathname, SANTE);
            return (
              <Link
                href={SANTE.href}
                aria-current={active ? "page" : undefined}
                className={`${itemClass} ${itemState(active)}`}
              >
                <IconBubble icon={SANTE.icon} active={active} />
                <span>{SANTE.label}</span>
              </Link>
            );
          })()}

          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={sheet === "plus"}
            onClick={() => setSheet("plus")}
            className={`${itemClass} ${itemState(plusActive)} md:ml-auto`}
          >
            <IconBubble icon={LayoutGrid} active={plusActive} />
            <span>Plus</span>
          </button>
        </div>
      </nav>

      {mounted && sheet === "noter" && createPortal(
        <Sheet title="Qu'est-ce que tu veux noter ?" onClose={fermer}>
          <div className="grid grid-cols-2 gap-2 pb-2">
            {NOTER_ACTIONS.map((item) => {
              const content = (
                <>
                  <item.icon size={22} className="shrink-0" />
                  <span className="min-w-0 text-left">
                    <span className="block text-sm font-bold leading-tight">{item.label}</span>
                    <span className="block text-[11px] font-medium leading-tight opacity-80">{item.hint}</span>
                  </span>
                </>
              );
              const className = `flex min-h-16 items-center gap-2.5 rounded-2xl border px-3 py-2.5 ${item.className}`;
              return item.kind === "animal" ? (
                <button
                  key={item.label}
                  type="button"
                  className={className}
                  onClick={() => {
                    setSheet(null);
                    ouvrir(item.action);
                  }}
                >
                  {content}
                </button>
              ) : (
                <Link key={item.label} href={item.href} className={className} onClick={() => setSheet(null)}>
                  {content}
                </Link>
              );
            })}
          </div>
        </Sheet>,
        document.body,
      )}

      {mounted && sheet === "plus" && createPortal(
        <Sheet title="Tout CESAM" onClose={fermer}>
          <div className="space-y-4 pb-2">
            {PLUS_GROUPS.map((group) => (
              <section key={group.title}>
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-gray-500">{group.title}</h3>
                <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200">
                  {group.links.map((link) => {
                    const current = pathname === link.href;
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          aria-current={current ? "page" : undefined}
                          onClick={() => setSheet(null)}
                          className={`flex min-h-12 items-center gap-3 px-3 text-sm font-semibold ${current ? "bg-green-50 text-green-900" : "text-gray-800 hover:bg-gray-50"}`}
                        >
                          <link.icon size={19} className="shrink-0 text-green-700" />
                          <span className="flex-1">{link.label}</span>
                          <ChevronRight size={16} className="text-gray-300" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Sheet>,
        document.body,
      )}

      {mounted && picker && createPortal(picker, document.body)}
    </>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="cesam-sheet-overlay print:hidden fixed inset-0 z-[65] flex items-end justify-center bg-black/40 md:items-center md:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="cesam-sheet max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white pb-[calc(1rem+env(safe-area-inset-bottom))] text-gray-900 shadow-2xl md:max-w-lg md:rounded-3xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white px-5 pb-2 pt-4">
          <h2 id={titleId} className="text-lg font-bold">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
          >
            <X size={22} />
          </button>
        </div>
        <div className="px-5">{children}</div>
      </div>
    </div>
  );
}
