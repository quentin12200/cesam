"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  Baby,
  Check,
  GripVertical,
  SlidersHorizontal,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ChevronDown,
  Euro,
  FileText,
  HeartHandshake,
  HeartPulse,
  Menu,
  House,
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
import styles from "./NavigationDrawer.module.css";
import { moveMenuItem, normalizeMenuOrder, type MenuOrder } from "@/lib/menu-order";
import BullHeadIcon from "@/components/BullHeadIcon";
import HoofPrintIcon from "@/components/HoofPrintIcon";
import { ACTION_VISUALS } from "@/components/action-visuals";
import FanQuickActions, { type FanAction } from "@/components/FanQuickActions";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import { useActionRapide } from "@/app/components/AccueilQuickActions";

// Menu principal CESAM.
// Téléphone : barre en bas de l'écran, à portée de pouce, avec « Noter » au centre.
// Ordinateur : destinations centrées en haut et bouton + flottant en bas à droite.
// Quatre destinations du quotidien ; tout le reste est rangé dans « Menu ».

type Icon = ComponentType<{ size?: number; className?: string }>;
type Destination = { href: string; label: string; icon: Icon; paths: string[] };

const JOURNEE: Destination = { href: "/", label: "Ma journée", icon: Sun, paths: [] };
const TROUPEAU: Destination = {
  href: "/troupeau",
  label: "Troupeau",
  icon: BullHeadIcon,
  paths: ["/troupeau", "/reproduction", "/velage", "/taureaux"],
};
const SANTE: Destination = {
  href: "/sanitaire",
  label: "Santé",
  icon: Stethoscope,
  paths: ["/sanitaire", "/pharmacie", "/ordonnances", "/parage"],
};
const PLUS_PATHS = ["/finances", "/config", "/soutien", "/stabulation"];

const NOTER_ACTIONS = {
  velage: { href: "/velage?nouveau=1", label: "Vêlage", icon: Baby, colors: "bg-rose-100 text-rose-900" },
  saillie: { action: "saillie", label: "Saillie / IA", icon: ACTION_VISUALS.saillieIA.icon, colors: "bg-fuchsia-100 text-fuchsia-900" },
  chaleur: { action: "chaleur", label: "Chaleur", icon: ACTION_VISUALS.chaleur.icon, colors: "bg-orange-100 text-orange-900" },
  pesee: { href: "/troupeau/pesee", label: "Pesée", icon: Scale, colors: "bg-green-100 text-green-900" },
  evenement: { action: "evenement", label: "Événement", icon: ACTION_VISUALS.evenementSanitaire.icon, colors: "bg-sky-100 text-sky-900" },
} satisfies Record<string, FanAction>;

const COLLER_ORDONNANCE = { href: "/ordonnances/coller", label: "Coller une ordonnance", icon: FileText, colors: "bg-teal-100 text-teal-900" } satisfies FanAction;

const AJOUTER_PARAGE = { href: "/parage?ajouter=1", label: "Parage", icon: HoofPrintIcon, colors: "bg-emerald-100 text-emerald-900" } satisfies FanAction;

const NOTER_ORDRE_MOBILE = ["chaleur", "saillie", "velage", "evenement", "pesee"] as const;

type MenuLink = { href: string; label: string; icon: Icon; submenu?: { primaryLabel: string; links: MenuLink[] } };
type MenuGroup = { title: string; icon: Icon; links: MenuLink[] };

const MENU_GROUPS: MenuGroup[] = [
  {
    title: "Troupeau", icon: BullHeadIcon,
    links: [
      { href: "/troupeau", label: "Tous les animaux", icon: Users },
      { href: "/troupeau/identification", label: "Identification", icon: Tags },
      { href: "/stabulation", label: "Lieux de vie", icon: House },
    ],
  },
  {
    title: "Reproduction", icon: HeartPulse,
    links: [
      { href: "/reproduction", label: "Suivi repro", icon: HeartPulse },
      { href: "/reproduction?filtre=JAUNE", label: "Échographies", icon: HeartPulse, submenu: {
        primaryLabel: "Échographies à faire",
        links: [{ href: "/reproduction/echographies", label: "Séances réalisées", icon: FileText }],
      } },
      { href: "/reproduction/calendrier", label: "Calendrier des gestations", icon: CalendarDays },
      { href: "/velage", label: "Vêlages", icon: Baby },
      { href: "/taureaux", label: "Taureaux", icon: BullHeadIcon },
      { href: "/troupeau/genealogie", label: "Généalogie", icon: Network },
    ],
  },
  {
    title: "Croissance", icon: Scale,
    links: [
      { href: "/troupeau/pesee", label: "Pesées", icon: Scale, submenu: {
        primaryLabel: "Faire une pesée",
        links: [{ href: "/troupeau/pesee/sessions", label: "Séances réalisées", icon: FileText }],
      } },
      { href: "/troupeau/gmq", label: "GMQ et poids", icon: Scale },
      { href: "/troupeau/sevrage", label: "Sevrage et tarissement", icon: CalendarDays },
    ],
  },
  {
    title: "Santé", icon: Stethoscope,
    links: [
      { href: "/sanitaire", label: "Suivi sanitaire", icon: Stethoscope },
      { href: "/sanitaire/vaccins", label: "Tableau vaccinal", icon: Syringe },
      { href: "/parage", label: "Parage", icon: HoofPrintIcon },
      { href: "/pharmacie", label: "Pharmacie", icon: Pill },
      { href: "/ordonnances", label: "Ordonnances", icon: FileText },
      { href: "/sanitaire/carnet", label: "Carnet sanitaire", icon: BookOpen },
    ],
  },
  {
    title: "Gestion", icon: Euro,
    links: [
      { href: "/finances", label: "Finances", icon: Euro },
      { href: "/finances?nouvelle=choix", label: "Sortie d’animaux", icon: LogOut },
    ],
  },
];
const MENU_UTILITIES: MenuLink[] = [
  { href: "/config", label: "Paramètres", icon: Settings },
  { href: "/soutien", label: "Soutien et ressources", icon: HeartHandshake },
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
  const { hrefWithOrigin } = useOriginNavigation();
  const noterAnchor = useRef<HTMLSpanElement>(null);
  const desktopAnchor = useRef<HTMLButtonElement>(null);
  const [desktopFan, setDesktopFan] = useState(false);
  const fanAnchor = desktopFan ? desktopAnchor.current : noterAnchor.current;
  function showFan(desktop: boolean) {
    setDesktopFan(desktop);
    setSheet("noter");
  }
  const animalFromFiche = /^\/troupeau\/(\d+)\/?$/.exec(pathname)?.[1];
  const orderedActions = desktopFan
    ? Object.values(NOTER_ACTIONS)
    : NOTER_ORDRE_MOBILE.map(key => NOTER_ACTIONS[key]);
  const fanActions = orderedActions.map(item => {
    if (!("href" in item)) return item;
    const link = item.href === "/troupeau/pesee" && animalFromFiche
      ? `${item.href}?animal=${encodeURIComponent(animalFromFiche)}`
      : item.href;
    return { ...item, href: hrefWithOrigin(link) };
  });
  const raccourcisSecondaires = [
    ...(pathname === COLLER_ORDONNANCE.href ? [] : [COLLER_ORDONNANCE]),
    AJOUTER_PARAGE,
  ].map(item => ({ ...item, href: hrefWithOrigin(item.href) }));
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
        <div className="relative mx-auto flex max-w-xl items-stretch px-1 md:max-w-none md:justify-center md:gap-1 md:px-3 md:py-1.5">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={sheet === "plus"}
            aria-controls={sheet === "plus" ? "cesam-menu" : undefined}
            onClick={() => setSheet("plus")}
            className={`${itemClass} ${itemState(plusActive)} md:absolute md:left-3 md:top-1.5`}
          >
            <IconBubble icon={Menu} active={plusActive} />
            <span>Menu</span>
          </button>

          {[JOURNEE].map((destination) => {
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
            aria-label="Ouvrir les actions rapides"
            aria-controls={sheet === "noter" && !desktopFan ? "cesam-fan-actions" : undefined}
            aria-expanded={sheet === "noter" && !desktopFan}
            onClick={() => showFan(false)}
            className={`${itemClass} text-green-800 md:hidden`}
          >
            <span ref={noterAnchor} className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-ocre-500 text-ocre-900 shadow-lg ring-4 ring-white">
              <Plus size={28} className="md:hidden" />
            </span>
            <span aria-hidden="true" className="invisible">Noter</span>
          </button>

          {[TROUPEAU].map((destination) => {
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

        </div>
      </nav>

      {mounted && createPortal(
        <button ref={desktopAnchor} type="button" aria-label="Ouvrir les actions rapides" title="Noter une action"
          aria-haspopup="dialog" aria-expanded={sheet === "noter" && desktopFan}
          aria-controls={sheet === "noter" && desktopFan ? "cesam-fan-actions" : undefined}
          onClick={() => showFan(true)}
          className="print:hidden fixed bottom-6 right-6 z-40 hidden h-14 w-14 items-center justify-center rounded-full bg-ocre-500 text-ocre-900 shadow-xl ring-4 ring-white hover:bg-ocre-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-800 md:flex">
          <Plus size={28} aria-hidden="true" />
        </button>, document.body,
      )}

      {mounted && sheet === "noter" && fanAnchor && createPortal(
        <FanQuickActions anchor={fanAnchor} corner={desktopFan} actions={fanActions} raccourcisSecondaires={raccourcisSecondaires} onClose={fermer} onAction={ouvrir} />,
        document.body,
      )}

      {mounted && sheet === "plus" && createPortal(
        <NavigationDrawer pathname={pathname} onClose={fermer} />,

        document.body,
      )}

      {mounted && picker && createPortal(picker, document.body)}
    </>
  );
}

const MENU_ORDER_KEY = "cesam-menu-order-v1";

function loadMenuOrder(): MenuOrder {
  try {
    return normalizeMenuOrder(MENU_GROUPS, JSON.parse(localStorage.getItem(MENU_ORDER_KEY) ?? "null"));
  } catch {
    return normalizeMenuOrder(MENU_GROUPS, null);
  }
}

// A handle works with both touch and mouse. The arrows are an equivalent
// keyboard-accessible control; the whole row never becomes a drag target.
function OrderList({ items, labels, onMove, name }: {
  items: string[];
  labels: Record<string, string>;
  onMove: (from: string, to: string) => void;
  name: string;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ from: string; pointer: number } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  function targetAt(event: PointerEvent<HTMLButtonElement>) {
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-menu-order-row]");
    return row && listRef.current?.contains(row) ? row.dataset.menuOrderRow ?? null : null;
  }
  function finish(event: PointerEvent<HTMLButtonElement>, drop: boolean) {
    if (drag.current?.pointer !== event.pointerId) return;
    const target = drop ? targetAt(event) : null;
    if (target) onMove(drag.current.from, target);
    drag.current = null;
    setActive(null);
    setOver(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return <ul ref={listRef} aria-label={name} className="space-y-1.5">
    {items.map((id, index) => <li key={id} data-menu-order-row={id}
      className={`flex min-h-12 items-center gap-1 rounded-xl border bg-white px-1 ${over === id && active !== id ? "border-green-700 bg-green-50" : "border-gray-200"} ${active === id ? "opacity-60" : ""}`}>
      <button type="button" aria-label={`Déplacer ${labels[id]}`} title="Glisser pour déplacer"
        className="flex h-11 w-10 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-green-700 active:cursor-grabbing"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { from: id, pointer: event.pointerId };
          setActive(id);
          setOver(id);
        }}
        onPointerMove={event => {
          if (drag.current?.pointer === event.pointerId) setOver(targetAt(event));
        }}
        onPointerUp={event => finish(event, true)}
        onPointerCancel={event => finish(event, false)}
        onLostPointerCapture={event => finish(event, false)}
      ><GripVertical size={20} aria-hidden="true" /></button>
      <span className="min-w-0 flex-1 text-sm font-semibold text-gray-800">{labels[id]}</span>
      <button type="button" aria-label={`Monter ${labels[id]}`} disabled={index === 0}
        onClick={() => onMove(id, items[index - 1])}
        className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-green-800 hover:bg-green-50 disabled:opacity-20"><ArrowUp size={18}/></button>
      <button type="button" aria-label={`Descendre ${labels[id]}`} disabled={index === items.length - 1}
        onClick={() => onMove(id, items[index + 1])}
        className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-green-800 hover:bg-green-50 disabled:opacity-20"><ArrowDown size={18}/></button>
    </li>)}
  </ul>;
}

function NavigationDrawer({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const [order, setOrder] = useState(loadMenuOrder);
  const [draft, setDraft] = useState<MenuOrder | null>(null);
  const [editGroup, setEditGroup] = useState("Troupeau");
  const [saveError, setSaveError] = useState(false);
  const groups = order.groups.map(title => {
    const group = MENU_GROUPS.find(item => item.title === title)!;
    return { ...group, links: order.links[title].map(href => group.links.find(link => link.href === href)!) };
  });
  const titleId = useId();
  const panelId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Prefer the most specific existing path, not the broad Troupeau prefix.
  const currentGroup = MENU_GROUPS.flatMap(group => group.links
    .filter(link => !link.href.includes("?") && (pathname === link.href || pathname.startsWith(link.href + "/")))
    .map(link => ({ title: group.title, length: link.href.length })))
    .sort((a, b) => b.length - a.length)[0]?.title;
  const [desktopGroup, setDesktopGroup] = useState(currentGroup ?? groups[0].title);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [expandedShortcut, setExpandedShortcut] = useState<string | null>(null);
  const selected = groups.find(group => group.title === desktopGroup) ?? groups[0];
  const editLinks = MENU_GROUPS.find(group => group.title === editGroup)!.links;

  function saveOrder() {
    if (!draft) return;
    try {
      localStorage.setItem(MENU_ORDER_KEY, JSON.stringify(draft));
      setOrder(draft);
      setDraft(null);
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
    };
    dialog.addEventListener("keydown", onKeyDown);
    return () => {
      dialog.removeEventListener("keydown", onKeyDown);
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  function renderLinks(links: MenuLink[], prefix = "") {
    return <ul className="space-y-1">
      {links.map(({ href, label, icon: Icon, submenu }, index) => {
        if (submenu) {
          const open = expandedShortcut === href;
          const childId = `${prefix}-sub-${index}`;
          return <li key={href}>
            <button type="button" aria-expanded={open} aria-controls={childId}
              onClick={() => setExpandedShortcut(open ? null : href)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-800 ${open ? "bg-green-50 text-green-950" : "text-gray-800 hover:bg-green-50"}`}>
              <Icon size={20} className="shrink-0 text-green-700" />
              <span className="flex-1">{label}</span>
              <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-green-700 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            <div id={childId} hidden={!open} className="ml-5 mt-1 border-l border-green-200 pl-2">
              {open && renderLinks([{ href, label: submenu.primaryLabel, icon: Icon }, ...submenu.links], childId)}
            </div>
          </li>;
        }
        const current = pathname === href;
        return (
          <li key={href}>
            <Link href={href} prefetch={false} aria-current={current ? "page" : undefined}
              onClick={event => {
                // A form/filter query on the same page must reinitialize that
                // page's local state, not just replace its URL.
                if (href.includes("?") && href.split("?")[0] === pathname &&
                    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  event.preventDefault();
                  window.location.assign(href);
                }
                onClose();
              }}
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-800 ${current ? "bg-green-100 text-green-950" : "text-gray-800 hover:bg-green-50"}`}>
              <Icon size={20} className="shrink-0 text-green-700" />
              <span className="flex-1">{label}</span>
              <ChevronRight size={16} className="shrink-0 text-gray-400" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>;
  }

  return (
    <dialog
      ref={dialogRef} id="cesam-menu" aria-labelledby={titleId}
      className={`${styles.drawer} print:hidden fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[94vw] max-w-[36rem] overflow-hidden border-0 bg-white p-0 text-gray-900 shadow-2xl`}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-green-800/10 bg-green-900 px-5 py-3 text-white">
          <div className="flex items-center gap-3">
            <Menu size={23} aria-hidden="true" />
            <h2 id={titleId} className="text-xl font-bold tracking-tight">{draft ? "Personnaliser" : "Menu"}</h2>
          </div>
          <button ref={closeRef} type="button" aria-label="Fermer le menu" onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
            <X size={23} />
          </button>
        </header>

        {draft ? <>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
            <p className="text-sm text-gray-600">Glisse les poignées ou utilise les flèches. L’ordre est mémorisé sur cet appareil.</p>
            <section>
              <h3 className="mb-2 text-sm font-bold text-green-950">Ordre des rubriques</h3>
              <OrderList name="Ordre des rubriques" items={draft.groups} labels={Object.fromEntries(groups.map(group => [group.title,group.title]))}
                onMove={(from,to) => setDraft(value => value && ({...value, groups: moveMenuItem(value.groups,from,to)}))} />
            </section>
            <section>
              <label htmlFor={panelId + "-edit-group"} className="mb-2 block text-sm font-bold text-green-950">Ordre des raccourcis dans</label>
              <select id={panelId + "-edit-group"} value={editGroup} onChange={event => setEditGroup(event.target.value)}
                className="mb-3 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-base font-semibold text-green-900">
                {draft.groups.map(title => <option key={title}>{title}</option>)}
              </select>
              <OrderList key={editGroup} name={`Raccourcis de ${editGroup}`} items={draft.links[editGroup]} labels={Object.fromEntries(editLinks.map(link => [link.href,link.label]))}
                onMove={(from,to) => setDraft(value => value && ({...value, links:{...value.links,[editGroup]:moveMenuItem(value.links[editGroup],from,to)}}))} />
            </section>
            <button type="button" onClick={() => setDraft(normalizeMenuOrder(MENU_GROUPS,null))}
              className="min-h-11 text-sm font-semibold text-green-800 underline">Rétablir l’ordre d’origine</button>
            {saveError && <p role="alert" className="text-sm text-red-700">L’ordre n’a pas pu être enregistré sur cet appareil. Réessaie.</p>}
          </div>
          <footer className="flex shrink-0 items-center gap-2 border-t border-gray-200 bg-white px-4 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]">
            <button type="button" onClick={() => {setDraft(null);setSaveError(false);}} className="min-h-11 flex-1 rounded-xl border border-gray-200 px-3 text-sm font-semibold">Annuler</button>
            <button type="button" onClick={saveOrder} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-green-800 px-3 text-sm font-bold text-white"><Check size={18}/> Enregistrer</button>
          </footer>
        </> : <>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 md:hidden">
          {groups.map(({ title, icon: Icon, links }, index) => {
            const open = mobileGroup === title;
            const sectionId = panelId + "-mobile-" + index;
            return <section key={title} className="mb-2 rounded-2xl border border-gray-200">
              <button type="button" aria-expanded={open} aria-controls={sectionId}
                onClick={() => setMobileGroup(open ? null : title)}
                className={`flex min-h-[58px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-800 ${open ? "bg-green-50 text-green-950" : "text-gray-800 hover:bg-green-50/60"}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-800"><Icon size={23} /></span>
                <span className="flex-1">{title}</span>
                <ChevronDown size={18} aria-hidden="true" className={`text-green-700 transition-transform ${open ? "rotate-180" : ""}`} />
              </button>
              <div id={sectionId} hidden={!open} className="px-2 pb-2">{open && renderLinks(links, sectionId)}</div>
            </section>;
          })}
        </div>

        <div className="hidden min-h-0 flex-1 md:grid md:grid-cols-[12rem_minmax(0,1fr)]">
          <div className="overflow-y-auto border-r border-gray-200 bg-gray-50/70 px-3 py-4">
            {groups.map(({ title, icon: Icon }) => (
              <button type="button" key={title} aria-pressed={selected.title === title} aria-controls={panelId + "-desktop"}
                onClick={() => setDesktopGroup(title)}
                className={`mb-2 flex min-h-14 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-800 ${selected.title === title ? "bg-green-100 text-green-950" : "text-gray-700 hover:bg-green-50"}`}>
                <Icon size={22} className="shrink-0 text-green-800" />
                <span className="flex-1">{title}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          <section id={panelId + "-desktop"} aria-label={selected.title} className="overflow-y-auto px-4 py-4">
            <h3 className="mb-3 px-3 text-base font-bold text-green-950">{selected.title}</h3>
            {renderLinks(selected.links, panelId + "-desktop")}
          </section>
        </div>

        <footer className="shrink-0 border-t border-gray-200 bg-gray-50 px-3 pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => {setEditGroup(selected.title);setDraft(order);setSaveError(false);}}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-green-800 hover:bg-green-100">
            <SlidersHorizontal size={19} aria-hidden="true"/> Personnaliser
          </button>
          {renderLinks(MENU_UTILITIES)}
        </footer>
        </>}
      </div>
    </dialog>
  );
}
