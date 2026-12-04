"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";


function CalfMascot() {
  const [jump, setJump] = useState(false);
  return <div className="cesam-calf-track" aria-label="Mascotte décorative">
    <style>{`
      .cesam-calf-track {position:relative;height:64px;overflow:hidden;pointer-events:none}
      .cesam-calf-walk {position:absolute;bottom:3px;left:0;animation:cesam-calf-cross 65s linear infinite;pointer-events:auto;background:transparent;border:0;padding:0;cursor:pointer}
      .cesam-calf-walk:hover,.cesam-calf-walk:focus-visible {animation-play-state:paused}
      .cesam-calf-leg {transform-box:fill-box;transform-origin:50% 0%;animation:cesam-calf-step .42s ease-in-out infinite alternate}
      .cesam-calf-tail {transform-origin:24px 26px;animation:cesam-calf-tail .8s ease-in-out infinite alternate}
      @keyframes cesam-calf-cross {0%,100% {transform:translateX(-100px);visibility:hidden} 2% {visibility:visible} 22% {transform:translateX(calc(min(70vw, 650px) - 85px));visibility:visible} 26%,96% {transform:translateX(calc(min(70vw, 650px) - 85px));visibility:hidden}}
      @keyframes cesam-calf-step {from {transform:rotate(-12deg)} to {transform:rotate(12deg)}}
      @keyframes cesam-calf-tail {from {transform:rotate(-8deg)} to {transform:rotate(18deg)}}
      @keyframes cesam-calf-hop {0%,100% {transform:translateY(0)} 50% {transform:translateY(-14px)}}
      @media(prefers-reduced-motion:reduce) {.cesam-calf-track {display:none}}
    `}</style>
    <button type="button" className="cesam-calf-walk" aria-label="Faire bondir le petit veau" onClick={() => setJump(true)}>
      <svg width="90" height="57" viewBox="0 0 100 64" aria-hidden="true" onAnimationEnd={() => setJump(false)} style={{animation:jump ? "cesam-calf-hop .55s ease-in-out" : undefined}}>
        <g fill="none" stroke="#94704b" strokeWidth="3" strokeLinecap="round"><path className="cesam-calf-tail" d="M24 26 Q10 19 12 36 L9 39"/></g>
        <g stroke="#99714d" strokeWidth="1.3" fill="#d8b58a">
          <path className="cesam-calf-leg" d="M28 39 L27 55 Q30 59 34 55 L36 39Z"/>
          <path className="cesam-calf-leg" style={{animationDelay:"-.42s"}} d="M59 39 L60 55 Q64 59 67 55 L67 38Z"/>
          <path d="M23 27 Q30 17 50 20 Q65 19 73 29 L72 38 Q56 47 30 41 Q20 39 23 27Z" fill="#e9c89b"/>
          <path className="cesam-calf-leg" style={{animationDelay:"-.21s"}} d="M36 39 L36 58 L43 58 L44 39Z" fill="#e9c89b"/>
          <path className="cesam-calf-leg" d="M64 37 L68 58 L75 58 L73 37Z" fill="#e9c89b"/>
          <path d="M65 30 Q63 15 76 14 Q90 12 92 28 L96 36 Q94 45 82 43 Q68 41 65 30Z" fill="#efd1aa"/>
          <path d="M71 19 Q57 8 57 18 Q60 27 71 23 M85 18 Q97 9 98 17 Q97 25 88 24" fill="#d9a67d"/>
          <ellipse cx="88" cy="36" rx="9" ry="6" fill="#e6b2a0"/>
        </g>
        <circle cx="82" cy="25" r="2.1" fill="#45382d"/><circle cx="91" cy="36" r="1.1" fill="#805b50"/>
      </svg>
    </button>
  </div>;
}

type Zone = {
  id: string;
  name: string;
  kind: "case" | "couloir" | "veaux";
  width: number;
  row: number;
  column: number;
  height: number;
  capacity: number;
  bull: boolean;
  parent: string;
};

type Building = { id: string; name: string; zones: Zone[]; kind?: "prairie" | "batiment" };
type Animal = { id: string; kind: "Vache" | "Taureau" | "Veau" | "Génisse"; due?: string; confirmedEmpty?: boolean; finishing?: boolean; place?: string; mother?: string; age?: string };
type Plan = { buildings: Building[]; animals: Animal[] };

type AnimalCategory = "depassees" | "imminentes" | "gestantes" | "confirmation" | "vides" | "engraissement" | "nonSevres" | "sevres" | "taureaux";
const categoryInfo: Record<AnimalCategory, {label: string; color: string}> = {
  depassees: {label: "Termes dépassés", color: "bg-red-200 text-red-950 ring-red-500"},
  imminentes: {label: "Vêlages imminents (0–7 j)", color: "bg-orange-200 text-orange-950 ring-orange-500"},
  gestantes: {label: "Femelles gestantes", color: "bg-emerald-100 text-emerald-950 ring-emerald-400"},
  confirmation: {label: "Gestation à confirmer", color: "bg-sky-100 text-sky-950 ring-sky-300"},
  vides: {label: "Femelles confirmées vides", color: "bg-slate-200 text-slate-900 ring-slate-400"},
  engraissement: {label: "Vaches à l’engraissement", color: "bg-stone-200 text-stone-900 ring-stone-400"},
  nonSevres: {label: "Veaux non sevrés", color: "bg-amber-50 text-stone-900 ring-amber-200"},
  sevres: {label: "Veaux sevrés", color: "bg-pink-100 text-pink-950 ring-pink-300"},
  taureaux: {label: "Taureaux", color: "bg-indigo-100 text-indigo-950 ring-indigo-400"},
};
function daysUntilDue(due: string) {
  const now = new Date();
  return Math.round((Date.parse(due) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}
function animalCategory(item: Animal): AnimalCategory {
  if (item.kind === "Taureau") return "taureaux";
  if (item.kind === "Veau") return item.mother ? "nonSevres" : "sevres";
  if (item.kind === "Vache" && item.finishing) return "engraissement";
  if (item.due && Number.isFinite(Date.parse(item.due))) {
    const days = daysUntilDue(item.due);
    return days < 0 ? "depassees" : days <= 7 ? "imminentes" : "gestantes";
  }
  return item.confirmedEmpty ? "vides" : "confirmation";
}
const pasture = "pre";
const storageKey = "cesam-stabulation-demo-epuree-v1";
const zone = (id: string, name: string, kind: Zone["kind"], row: number, column: number, width: number, parent = ""): Zone =>
  ({ id, name, kind, row, column, width, height: 1, parent, capacity: 8, bull: false });

const initial: Plan = {
  buildings: [
    { id: "nord", name: "Stabulation Nord", zones: [
      { ...zone("a", "", "case", 1, 1, 3), height: 2, bull: true },
      { ...zone("a-veaux", "", "veaux", 3, 1, 3, "a"), capacity: 0 },
      { ...zone("b-veaux", "", "veaux", 4, 1, 3, "b"), capacity: 0 },
      { ...zone("b", "", "case", 5, 1, 3), height: 4, capacity: 16 },
      { ...zone("d", "", "case", 9, 1, 3), height: 2 },
      { ...zone("couloir", "Couloir central", "couloir", 1, 4, 1), height: 10 },
      { ...zone("e", "", "case", 1, 5, 3), height: 2 },
      { ...zone("e-veaux", "", "veaux", 3, 5, 3, "e"), capacity: 0 },
      { ...zone("f-veaux", "", "veaux", 4, 5, 3, "f"), capacity: 0 },
      { ...zone("f", "", "case", 5, 5, 3), height: 4 },
      { ...zone("g", "", "case", 9, 5, 3), height: 2 },
    ] },
    { id: "sud", name: "Stabulation Sud", zones: [
      { ...zone("c", "Case C", "case", 1, 1, 3), capacity: 4, bull: true },
      zone("c-veaux", "Coin à veaux C", "veaux", 1, 4, 2, "c"),
      zone("c2", "Couloir d’alimentation", "couloir", 2, 1, 5),
    ] },
  ],
  animals: [
    { id: "1001", kind: "Vache", place: "a", due: "2026-12-05" },
    { id: "1002", kind: "Vache", due: "2026-12-20" },
    { id: "1003", kind: "Vache", place: pasture },
    { id: "2001", kind: "Taureau", place: "a" },
    { id: "3001", kind: "Veau", mother: "1001", age: "2 mois" },
    { id: "3002", kind: "Veau", mother: "1002", age: "3 semaines" },
    { id: "4001", kind: "Génisse" },
    { id: "3003", kind: "Veau", age: "8 mois" },
  ],
};

function expandDemoHerd(saved: Plan): Plan {
  const animals = [...saved.animals];
  const ids = new Set(animals.map(item => item.id));
  const add = (item: Animal) => {
    if (ids.has(item.id)) return false;
    ids.add(item.id); animals.push(item); return true;
  };
  const existingCows = animals.filter(item => item.kind === "Vache").length;
  for (let i = 0, added = existingCows; added < 68 && i < 1000; i++) {
    const id = String(1100 + i);
    const due = i < 45 ? new Date(Date.UTC(2026, 11, 2 + i * 4 - 4)).toISOString().slice(0, 10) : undefined;
    if (add({ id, kind: "Vache", ...(due ? { due } : {}) })) {
      added++;
      if (i % 3 === 0) add({ id: String(5100 + i), kind: "Veau", mother: id, age: (1 + i % 5) + " mois" });
    }
  }
  for (let i = 0; i < 15; i++) add({ id: String(4200 + i), kind: "Génisse", age: (12 + i % 12) + " mois", ...(i < 5 ? { due: new Date(Date.UTC(2027, 0, 8 + i * 7)).toISOString().slice(0,10) } : {}) });
  for (let i = 0; i < 20; i++) add({ id: String(6100 + i), kind: "Veau", age: (8 + i % 4) + " mois" });
  add({ id: "2002", kind: "Taureau" });
  add({ id: "2003", kind: "Taureau" });
  // Dedicated fictitious finishing cows; never infer finishing from unknown gestation.
  for (let i = 0; i < 6; i++) add({ id: String(7200 + i), kind: "Vache", finishing: true });
  return { ...saved, buildings: saved.buildings.some(site => site.id === pasture) || !animals.some(item => item.place === pasture) ? saved.buildings : [...saved.buildings, { id: pasture, name: "Au pré", kind: "prairie", zones: [] }], animals: animals.map(item => ["1150", "1151", "1152", "4212"].includes(item.id) && !item.due && !item.finishing && item.confirmedEmpty === undefined ? { ...item, confirmedEmpty: true } : item) };
}

function mergeSavedLeftCases(saved: Plan): Plan {
  const north = saved.buildings.find(site => site.id === "nord");
  const second = north?.zones.find(box => box.id === "b" && box.kind === "case");
  const third = north?.zones.find(box => box.id === "c" && box.kind === "case");
  if (!second || !third || second.column !== third.column ||
      second.width !== third.width || second.row + second.height !== third.row) return saved;
  return {
    ...saved,
    buildings: saved.buildings.map(site => site.id === "nord" ? {
      ...site,
      zones: site.zones.filter(box => box.id !== "c").map(box =>
        box.id === "b" ? { ...box, height: second.height + third.height,
          capacity: second.capacity + third.capacity, bull: second.bull || third.bull } :
        box.parent === "c" ? { ...box, parent: "b" } : box),
    } : site),
    animals: saved.animals.map(animal => animal.place === "c" ? { ...animal, place: "b" } : animal),
  };
}

function location(animal: Animal, plan: Plan) {
  const place = animal.mother ? plan.animals.find(item => item.id === animal.mother)?.place : animal.place;
  if (plan.buildings.some(site => site.kind === "prairie" && site.id === place)) return place;
  const building = plan.buildings.find(item => item.zones.some(box => box.id === place && box.kind === "case"));
  return animal.mother ? building?.zones.find(box => box.kind === "veaux" && box.parent === place)?.id ?? place : place;
}

export default function Stabulation() {
  const [plan, setPlan] = useState(initial);
  const [ready, setReady] = useState(false);
  const [buildingId, setBuildingId] = useState("nord");
  const [buildingAction, setBuildingAction] = useState<"add" | "rename" | "delete" | null>(null);
  const [buildingDraft, setBuildingDraft] = useState("");
  const [buildingKind, setBuildingKind] = useState<"batiment" | "prairie">("batiment");
  const [editing, setEditing] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; pointer: number; x: number; y: number; column: number; row: number; stepX: number; stepY: number; resize: boolean; width: number; height: number } | null>(null);
  const [preview, setPreview] = useState<{ id: string; column: number; row: number; width: number; height: number; valid: boolean; layout?: Zone[] } | null>(null);
  const [zoneMenu, setZoneMenu] = useState<string | null>(null);
  const [zoneDelete, setZoneDelete] = useState<string | null>(null);
  const [zoneEdit, setZoneEdit] = useState<string | null>(null);
  const [capacityEdit, setCapacityEdit] = useState<string | null>(null);
  const [capacityDraft, setCapacityDraft] = useState("");
  const [bullDraft, setBullDraft] = useState(false);
  const [zoneMenuPosition, setZoneMenuPosition] = useState({ left: 0, top: 0 });
  const [onlyUnplaced, setOnlyUnplaced] = useState(true);
  const [query, setQuery] = useState("");
  const [widePlan, setWidePlan] = useState(false);
  const [listMode, setListMode] = useState<"terme" | "suitees" | "nonSuitees">("terme");
  const [group, setGroup] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [notice, setNotice] = useState("");
  const [newNumber, setNewNumber] = useState("");
  const [newKind, setNewKind] = useState<Animal["kind"] | "Engraissement">("Vache");
  const [motherNumber, setMotherNumber] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setPlan(expandDemoHerd(mergeSavedLeftCases(JSON.parse(saved))));
      else setPlan(expandDemoHerd(initial));
    } catch { /* The demo can run without browser storage. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(plan)); } catch { /* Storage is optional. */ }
  }, [plan, ready]);

  const building = plan.buildings.find(item => item.id === buildingId) ?? plan.buildings[0];
  const zones = plan.buildings.flatMap(item => item.zones);
  const gridRows = Math.max(10, ...building.zones.map(box => box.row + box.height - 1)) + (editing ? 4 : 0);
  const gridColumns = Math.max(7, ...building.zones.map(box => box.column + box.width - 1)) + (editing ? 3 : 0);
  const unplaced = plan.animals.filter(animal => !location(animal, plan));
  const available = unplaced;
  const reserve = "reserve";
  const animal = plan.animals.find(item => item.id === selected);
  const count = (id: string, kind: Animal["kind"]) => plan.animals.filter(item => item.kind === kind && !item.mother && item.place === id).length;
  const occupiedTotal = (box: Zone) => count(box.id, "Vache") + count(box.id, "Génisse") + count(box.id, "Veau") + count(box.id, "Taureau");
  const totalCapacity = (box: Zone) => box.capacity + Number(box.bull);
  const free = (box: Zone) => Math.max(0, totalCapacity(box) - occupiedTotal(box));
  const button = "rounded-lg border border-slate-400 px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50";
  const input = "w-full rounded-lg border border-slate-400 bg-white px-2 py-2";

  function saveBuilding() {
    const name = buildingDraft.trim();
    if (!name) { setNotice("Saisis un nom de lieu."); return; }
    if (buildingAction === "add") {
      const site: Building = { id: crypto.randomUUID(), name, kind: buildingKind, zones: [] };
      setPlan(current => ({ ...current, buildings: [...current.buildings, site] }));
      setBuildingId(site.id);
      setCapacityEdit(null);
      setEditing(buildingKind === "batiment");
    } else if (buildingAction === "rename") {
      setPlan(current => ({ ...current, buildings: current.buildings.map(site => site.id === building.id ? { ...site, name } : site) }));
    }
    setBuildingAction(null);
    setNotice("Lieu enregistré.");
  }

  function deleteBuilding() {
    if (plan.buildings.length <= 1) { setNotice("Conserve au moins un lieu. Tu peux ajouter la nouvelle avant de supprimer celle-ci."); return; }
    const ids = new Set([building.id, ...building.zones.map(box => box.id)]);
    const remaining = plan.buildings.filter(site => site.id !== building.id);
    setPlan(current => ({ ...current, buildings: remaining,
      animals: current.animals.map(item => item.place && ids.has(item.place) ? { ...item, place: undefined } : item)
    }));
    setBuildingId(remaining[0].id);
    setCapacityEdit(null);
    setSelected("");
    
    setGroup([]);
    setOnlyUnplaced(true);
    setEditing(false);
    setBuildingAction(null);
    setNotice("Lieu supprimé. Ses animaux ont été remis dans la liste à placer.");
  }

  function canPlace(box: Zone, column: number, row: number, width = box.width, height = box.height) {
    return column >= 1 && row >= 1 && column + width - 1 <= gridColumns && row + height - 1 <= 100 &&
      !building.zones.some(other => other.id !== box.id && column < other.column + other.width &&
        column + width > other.column && row < other.row + other.height && row + height > other.row);
  }

  // Insert/remove grid space at the resized zone's trailing edges.
  // Shift downstream zones together; extend zones crossing the insertion line
  // (notably the central corridor), keeping IDs, capacities and animals intact.
  function resizeLayout(box: Zone, width: number, height: number): Zone[] | null {
    const right = box.column + box.width;
    const bottom = box.row + box.height;
    const dx = width - box.width;
    const dy = height - box.height;
    const next = building.zones.map(other => {
      if (other.id === box.id) return { ...other, width, height };
      let { column, row, width: w, height: h } = other;
      if (dx > 0) {
        if (column >= right) column += dx;
        else if (column + w > right) w += dx;
      }
      if (dy > 0) {
        if (row >= bottom) row += dy;
        else if (row + h > bottom) h += dy;
      }
      return { ...other, column, row, width: w, height: h };
    });
    const overlap = (a: Zone, b: Zone) => a.column < b.column + b.width && a.column + a.width > b.column && a.row < b.row + b.height && a.row + a.height > b.row;
    if (next.some((a,i) => a.column + a.width - 1 > 100 || a.row + a.height - 1 > 100 || next.slice(i + 1).some(b => overlap(a,b)))) return null;
    return next;
  }

  function startZoneDrag(event: ReactPointerEvent<HTMLElement>, box: Zone) {
    if (!editing || event.button !== 0 || !gridRef.current || (event.target as HTMLElement).closest("button,input,select")) return;
    const resize = !!(event.target as HTMLElement).closest("[data-resize]");
    const rect = gridRef.current.getBoundingClientRect();
    const css = getComputedStyle(gridRef.current);
    const gapX = parseFloat(css.columnGap) || 0;
    const gapY = parseFloat(css.rowGap) || 0;
    dragRef.current = { id: box.id, pointer: event.pointerId, x: event.clientX, y: event.clientY,
      column: box.column, row: box.row, resize, width: box.width, height: box.height, stepX: (rect.width + gapX) / gridColumns, stepY: (rect.height + gapY) / gridRows };
    event.currentTarget.setPointerCapture(event.pointerId);
    setZoneMenu(null); setZoneEdit(null); setZoneDelete(null);
    setPreview({ id: box.id, column: box.column, row: box.row, width: box.width, height: box.height, valid: true });
    event.preventDefault();
  }

  function dragPosition(event: ReactPointerEvent<HTMLElement>, box: Zone) {
    const drag = dragRef.current;
    if (!drag || drag.id !== box.id || drag.pointer !== event.pointerId) return null;
    if (drag.resize) {
      const width = Math.max(1, Math.min(gridColumns + 1 - drag.column, drag.width + Math.round((event.clientX - drag.x) / drag.stepX)));
      const height = Math.max(1, Math.min(gridRows - drag.row + 1, drag.height + Math.round((event.clientY - drag.y) / drag.stepY)));
      const layout = resizeLayout(box, width, height);
      return { id: box.id, column: drag.column, row: drag.row, width, height, valid: !!layout, layout: layout ?? undefined };
    }
    const column = Math.max(1, Math.min(gridColumns + 1 - box.width, drag.column + Math.round((event.clientX - drag.x) / drag.stepX)));
    const row = Math.max(1, Math.min(gridRows - box.height + 1, drag.row + Math.round((event.clientY - drag.y) / drag.stepY)));
    return { id: box.id, column, row, width: box.width, height: box.height, valid: canPlace(box, column, row), layout: undefined as Zone[] | undefined };
  }

  function finishZoneDrag(event: ReactPointerEvent<HTMLElement>, box: Zone) {
    const next = dragPosition(event, box);
    if (!next) return;
    dragRef.current = null; setPreview(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (next.column === box.column && next.row === box.row && next.width === box.width && next.height === box.height) return;
    if (!next.valid) { setNotice("Cet emplacement est déjà occupé. Essaie une zone libre."); return; }
    if (next.layout) {
      setPlan(current => ({ ...current, buildings: current.buildings.map(site => site.id === building.id ? { ...site, zones: next.layout! } : site) }));
    } else editZone(box.id, { column: next.column, row: next.row, width: next.width, height: next.height });
    setNotice("Zone modifiée. Les capacités, animaux et associations restent inchangés.");
  }

  function editZone(id: string, changes: Partial<Zone>) {
    setPlan(current => ({ ...current, buildings: current.buildings.map(item =>
      item.id === building.id ? { ...item, zones: item.zones.map(box => box.id === id ? { ...box, ...changes } : box) } : item,
    ) }));
  }

  function deleteZone(box: Zone) {
    const ids = new Set([box.id, ...building.zones.filter(item => item.kind === "veaux" && item.parent === box.id).map(item => item.id)]);
    setPlan(current => ({ ...current, buildings: current.buildings.map(site => site.id === building.id ? { ...site, zones: site.zones.filter(item => !ids.has(item.id)) } : site),
      animals: current.animals.map(item => item.place && ids.has(item.place) ? { ...item, place: undefined } : item) }));
    setZoneDelete(null); setZoneMenu(null); setZoneEdit(null); setCapacityEdit(null); setSelected(""); setGroup([]); 
    setNotice(box.kind === "veaux" ? "Coin à veaux supprimé. Les veaux restent avec leur mère." : "Zone supprimée. Les animaux concernés restent dans le troupeau et reviennent dans la liste à placer.");
  }

  function splitCase(box: Zone) {
    if (box.kind !== "case" || box.height < 2) return;
    const firstHeight = Math.ceil(box.height / 2);
    const occupied = Math.max(0, occupiedTotal(box) - Number(box.bull));
    const firstCapacity = Math.min(box.capacity, Math.max(occupied, Math.ceil(box.capacity * firstHeight / box.height)));
    const second: Zone = { ...box, id: crypto.randomUUID(), row: box.row + firstHeight, height: box.height - firstHeight, capacity: box.capacity - firstCapacity, bull: false };
    setPlan(current => ({ ...current, buildings: current.buildings.map(site => site.id === building.id ? { ...site, zones: site.zones.flatMap(item => item.id === box.id ? [{ ...item, height: firstHeight, capacity: firstCapacity }, second] : [item]) } : site) }));
    setZoneMenu(null); setZoneEdit(null);
    setNotice("Case séparée. Les animaux et coins à veaux restent associés à la première case ; ajuste les capacités si nécessaire.");
  }

  function saveCapacity(box: Zone) {
    const value = Number(capacityDraft);
    const occupied = occupiedTotal(box);
    if (!bullDraft && count(box.id, "Taureau") > 0) { setNotice("Déplace le taureau avant de retirer cette possibilité."); return; }
    if (!capacityDraft.trim() || !Number.isSafeInteger(value) || value + Number(bullDraft) < occupied || value < 0) {
      setNotice("La capacité doit être un nombre entier d’au moins " + occupied + " places.");
      return;
    }
    editZone(box.id, { capacity: value, bull: bullDraft });
    setCapacityEdit(null);
    setNotice("Capacité enregistrée : " + (value + Number(bullDraft)) + " places.");
  }

  function addZone(kind: Zone["kind"]) {
    const nextRow = Math.max(0, ...building.zones.map(box => box.row + box.height - 1)) + 1;
    const parent = kind === "veaux" ? building.zones.find(box =>
      box.kind === "case" && !building.zones.some(other => other.kind === "veaux" && other.parent === box.id)
    ) : undefined;
    if (kind === "veaux" && !parent) {
      setNotice("Ajoute une case qui n’a pas encore de coin à veaux.");
      return;
    }
    const names = { case: "Nouvelle case", couloir: "Couloir d’alimentation", veaux: "Coin à veaux" };
    const newZone = zone(crypto.randomUUID(), names[kind], kind, nextRow, 1, 6, parent?.id);
    setPlan(current => ({ ...current, buildings: current.buildings.map(item =>
      item.id === building.id ? { ...item, zones: [...item.zones, newZone] } : item,
    ) }));
    setNotice("");
  }

  function addAnimal() {
    const id = newNumber.trim();
    if (!/^\d{4}$/.test(id) || plan.animals.some(item => item.id === id)) {
      setNotice("Saisis un numéro de boucle unique à quatre chiffres.");
      return;
    }
    const mother = plan.animals.find(item => item.id === motherNumber.trim() && item.kind === "Vache");
    if (newKind === "Veau" && motherNumber.trim() && !mother) {
      setNotice("Choisis d’abord une vache présente dans la liste comme mère.");
      return;
    }
    setPlan(current => ({ ...current, animals: [...current.animals, {
      id, kind: newKind === "Engraissement" ? "Vache" : newKind, ...(newKind === "Engraissement" ? { finishing: true } : {}), ...(newKind === "Veau" && mother ? { mother: mother.id } : {}),
    }] }));
    setNewNumber("");
    setMotherNumber("");
    setNotice("Boucle " + id + " ajoutée à la liste à placer.");
  }

  function mergeCases(firstId: string, secondId: string) {
    const first = building.zones.find(item => item.id === firstId);
    const second = building.zones.find(item => item.id === secondId);
    if (!first || !second || first.kind !== "case" || second.kind !== "case" ||
        first.column !== second.column || first.width !== second.width ||
        first.row + first.height !== second.row || first.bull && second.bull) {
      setNotice("Ces deux cases ne peuvent pas être réunies dans le plan.");
      return;
    }
    setPlan(current => ({
      buildings: current.buildings.map(site => site.id === building.id ? {
        ...site,
        zones: site.zones.filter(item => item.id !== secondId).map(item =>
          item.id === firstId ? { ...item, height: first.height + second.height,
            capacity: first.capacity + second.capacity, bull: first.bull || second.bull } :
          item.parent === secondId ? { ...item, parent: firstId } : item),
      } : site),
      animals: current.animals.map(item => item.place === secondId ? { ...item, place: firstId } : item),
    }));
    setNotice("Les deux cases ont été réunies.");
  }

  function choose(animalId: string) {
    setSelected(animalId);
    
    setNotice("");
  }

  function move(animalId: string, target: string) {
    const moving = plan.animals.find(item => item.id === animalId);
    if (!moving || moving.mother) return;
    const box = zones.find(item => item.id === target && item.kind === "case");
    if (target !== reserve && !box && !plan.buildings.some(site => site.kind === "prairie" && site.id === target)) return;
    const movers = plan.animals.filter(item => (group.includes(animalId) ? group.includes(item.id) : item.id === animalId) && !item.mother && item.place !== (target === reserve ? undefined : target));
    if (!movers.length) return;
    if (box && (movers.filter(item => item.kind === "Taureau").length > (box.bull ? 1 - count(box.id, "Taureau") : 0))) { setNotice("Pas assez de places taureau."); return; }
    if (box && movers.length > free(box)) {
      setNotice("Cette case est pleine.");
      return;
    }
    setPlan(current => ({ ...current, animals: current.animals.map(item =>
      movers.some(member => member.id === item.id) ? { ...item, place: target === reserve ? undefined : target } : item,
    ) }));
    setSelected("");
    setGroup([]);
    
    setNotice(target === reserve ? "Animal remis dans la liste à placer." : box ? "Animal déplacé dans la case sélectionnée." : "Animal placé au pré.");
  }

  function animalDetails(item: Animal) {
    const lines = [item.kind + " " + item.id, categoryInfo[animalCategory(item)].label];
    if (item.kind === "Vache" || item.kind === "Génisse") {
      if (item.finishing) lines.push("Destination : engraissement");
      else if (item.due) {
        const now = new Date();
        const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        const days = Math.round((Date.parse(item.due) - today) / 86400000);
        lines.push("Terme prévu : " + item.due.split("-").reverse().join("/"));
        lines.push(days < 0 ? "Terme dépassé de " + (-days) + " j" : days === 0 ? "Terme aujourd’hui" : "Vêlage prévu dans " + days + " j");
      } else lines.push(item.confirmedEmpty ? "Diagnostic : non gestante" : "Diagnostic de gestation à confirmer");
      const calves = plan.animals.filter(calf => calf.mother === item.id);
      lines.push(...(calves.length ? calves.map(calf => "Veau non sevré : " + calf.id + (calf.age ? " · " + calf.age : "")) : ["Aucun veau non sevré associé"]));
    }
    if (item.kind === "Veau") lines.push(item.mother ? "Mère : " + item.mother + " · non sevré" : "Sevré", item.age || "Âge non renseigné");
    return lines.join("\n");
  }

  function positionLabel(item: Animal) {
    const id = location(item, plan);
    const site = plan.buildings.find(site => site.id === id || site.zones.some(box => box.id === id));
    return site ? site.name : "À placer";
  }

  return (
    <main className="mx-auto max-w-none space-y-2 px-3 py-2 text-slate-900">
      <nav className="flex items-center justify-between text-xs"><Link href="/lab" className="underline">Retour au Labo</Link><Link href="/stabulation" className="underline">Version A · actuelle</Link></nav>
      <header className="space-y-2">
        <h1 className="text-xl font-semibold">Mes lieux de vie <span className="text-xs font-normal text-slate-500">· Version B épurée</span></h1>
        <p className="text-sm">Essai Labo · animaux fictifs · plan enregistré sur cet appareil</p>
        <p className="text-sm font-medium" aria-live="polite">
          {unplaced.length ? (plan.animals.length - unplaced.length) + " animaux localisés sur " + plan.animals.length : "Tous les animaux sont localisés"}
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true"><div className="h-full bg-emerald-600" style={{width: (plan.animals.length ? 100 * (plan.animals.length - unplaced.length) / plan.animals.length : 100) + "%"}} /></div>
        <button type="button" className={button} aria-pressed={onlyUnplaced} onClick={() => setOnlyUnplaced(!onlyUnplaced)}>
          {onlyUnplaced ? "Voir tous les animaux" : "Voir les " + available.length + " à placer"}
        </button>
      </header>

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Lieux de vie</h2>
        <details className="relative z-30">
          <summary className="cursor-pointer list-none rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm font-medium hover:bg-slate-100" aria-label="Gérer les lieux de vie">⋯ Gérer</summary>
          <div className="absolute right-0 mt-1 w-56 rounded-lg border border-slate-300 bg-white p-1 shadow-lg">
            <button type="button" className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setBuildingDraft(""); setBuildingKind("batiment"); setBuildingAction("add"); }}>＋ Ajouter un lieu</button>
            <button type="button" className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setBuildingDraft(building.name); setBuildingAction("rename"); }}>✎ Renommer la sélection</button>
            <button type="button" disabled={plan.buildings.length <= 1} className="block w-full rounded px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-40" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setBuildingAction("delete"); }}>Supprimer la sélection</button>
          </div>
        </details>
      </div>
      {(buildingAction === "add" || buildingAction === "rename") && <form className="flex flex-wrap items-end gap-2 rounded-lg border border-emerald-500 bg-emerald-50 p-2" onSubmit={event => { event.preventDefault(); saveBuilding(); }}>
        <label className="min-w-[220px] flex-1 text-sm font-medium">{buildingAction === "add" ? "Nom du nouveau lieu" : "Renommer " + building.name}
          <input autoFocus className={input} value={buildingDraft} required onChange={event => setBuildingDraft(event.target.value)} />
        </label>
        {buildingAction === "add" && <label className="text-sm font-medium">Type de lieu<select className={input} value={buildingKind} onChange={event => setBuildingKind(event.target.value as typeof buildingKind)}><option value="batiment">Bâtiment</option><option value="prairie">Prairie</option></select></label>}
        <button type="submit" className={button} disabled={!buildingDraft.trim()}>Enregistrer</button>
        <button type="button" className={button} onClick={() => setBuildingAction(null)}>Annuler</button>
      </form>}
      {buildingAction === "delete" && <section className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm" role="alert">
        <p className="font-semibold">Supprimer « {building.name} » ?</p>
        <p>Le lieu sera supprimé. Les {plan.animals.filter(item => location(item, plan) === building.id || building.zones.some(box => box.id === location(item, plan))).length} animaux présents seront remis dans la liste à placer, sans être supprimés.</p>
        <div className="mt-2 flex gap-2"><button type="button" className={button + " text-red-700"} onClick={deleteBuilding}>Confirmer la suppression</button><button type="button" className={button} onClick={() => setBuildingAction(null)}>Annuler</button></div>
      </section>}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {plan.buildings.map(site => {
          const cases = site.zones.filter(box => box.kind === "case");
          const calves = plan.animals.filter(item => item.mother && site.zones.some(box => box.id === location(item, plan))).length;
          return (
            <button type="button" key={site.id} aria-pressed={site.id === building.id}
              className={button + " shrink-0 text-left " + (site.id === building.id ? "bg-emerald-100 ring-2 ring-emerald-600" : "bg-white")}
              onClick={() => { setCapacityEdit(null); setBuildingAction(null); setZoneMenu(null); setZoneEdit(null); setZoneDelete(null); setEditing(false); setBuildingId(site.id); }} onDragOver={event => { if (!editing && site.kind === "prairie") event.preventDefault(); }} onDrop={event => { if (!editing && site.kind === "prairie") { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), site.id); } }}>
              <strong className="block text-base">{site.name}</strong>
              {site.kind === "prairie" ? "Prairie · " + plan.animals.filter(item => location(item, plan) === site.id).length + " animaux" : cases.reduce((sum, box) => sum + free(box), 0) + " places libres · " + calves + " veaux à la mère"}
            </button>
          );
        })}
      </div>

      <div className={"grid gap-2 lg:items-start " + (widePlan ? "" : "lg:grid-cols-[minmax(0,1fr)_280px]")}>
      <section className="min-w-0 space-y-2" aria-label="Lieu sélectionné">
      {building.kind === "prairie" ? <div className="min-h-[240px] rounded-xl border border-emerald-300 bg-emerald-50 p-4" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), building.id); }}>
        <h2 className="text-lg font-bold">{building.name} · {plan.animals.filter(item => location(item, plan) === building.id).length} animaux</h2><p className="mb-3 text-sm text-slate-600">Glisse les animaux ici.</p>
        <div className="flex flex-wrap gap-2">{plan.animals.filter(item => location(item, plan) === building.id && !item.mother).map(item => <div key={item.id} className="rounded border border-emerald-200 bg-white p-1"><button type="button" draggable onDragStart={event => event.dataTransfer.setData("text/plain", item.id)} onClick={event => event.ctrlKey ? setGroup(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current,item.id]) : choose(item.id)} title={animalDetails(item)} className={"rounded px-2 py-1 text-xs font-bold ring-1 " + categoryInfo[animalCategory(item)].color}>{item.id}</button>{plan.animals.filter(calf => calf.mother === item.id).map(calf => <div key={calf.id} className="mt-1 text-xs text-slate-700">↳ {calf.id}</div>)}</div>)}</div>
        {animal && <button type="button" className={button + " mt-3"} onClick={() => move(animal.id, building.id)}>Placer {animal.id} ici</button>}
      </div> : <>

        <div className="flex flex-wrap gap-2">
          {editing && <>
            <button type="button" className={button} onClick={() => addZone("case")}>Ajouter une case</button>
            <button type="button" className={button} onClick={() => addZone("couloir")}>Ajouter un couloir</button>
            <button type="button" className={button} onClick={() => addZone("veaux")}>Ajouter un coin à veaux</button>
          </>}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-emerald-950">{building.name}</h2>
            <details className="mt-1 text-xs"><summary className="cursor-pointer text-slate-600">Légende des couleurs</summary><div className="mt-1 flex flex-wrap gap-1">{Object.entries(categoryInfo).map(([key, info]) => <span key={key} className={"rounded px-1.5 py-0.5 ring-1 " + info.color}>{info.label}</span>)}</div></details>
            <p className="text-sm text-slate-600">{editing ? "Glisse une zone pour la déplacer. En agrandissant son coin inférieur droit, les zones suivantes se décalent automatiquement." : "Glisse les numéros dans les cases. Coche plusieurs animaux pour les déplacer ensemble."}</p>
          </div>
          <div className="flex gap-1"><button type="button" className={button} aria-pressed={widePlan} onClick={() => setWidePlan(!widePlan)}>{widePlan ? "Afficher la liste" : "Agrandir le plan"}</button><button type="button" className={button} aria-pressed={editing} onClick={() => { setEditing(!editing); setZoneMenu(null); setZoneEdit(null); setZoneDelete(null); setPreview(null); dragRef.current = null; }}>
            {editing ? "Terminer la modification" : "Modifier le plan"}
          </button></div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#c4d7cf] bg-[#edf4ed] p-2">
          <div ref={gridRef}
            className={"relative mx-auto grid min-w-[420px] gap-1 " + (editing ? "select-none" : "transition-transform duration-300")}
            style={{
              gridTemplateColumns: "repeat(" + gridColumns + ", minmax(0, 1fr))",
              gridTemplateRows: "repeat(" + gridRows + ", minmax(0, 1fr))",
              height: "clamp(360px, calc(100dvh - 260px), 720px)",
            }}
          >
            {editing && Array.from({length: gridRows * gridColumns}, (_, i) => <div key={"grid-" + i} aria-hidden="true" className="pointer-events-none rounded border border-dashed border-slate-400/40" style={{gridColumn: i % gridColumns + 1, gridRow: Math.floor(i / gridColumns) + 1}} />)}
            {building.zones.map(box => (
              <article key={box.id}
                className={"relative min-w-0 min-h-0 overflow-auto rounded-md p-0.5 " + (editing ? "cursor-grab touch-none select-none active:cursor-grabbing " : "") + (preview?.id === box.id ? "opacity-40 " : "") + (
                  box.kind === "couloir" ? "border border-[#abc7c3] bg-[#bdd4d0] text-[#315d59]" :
                  box.kind === "veaux" ? "border-2 border-[#bca96b] bg-[#efe6c6] text-[#3a4e47] shadow-sm" :
                  "border-2 border-[#487570] bg-[#c4e0db] text-[#194e4a] shadow-sm"
                )}
                style={{
                  gridColumn: box.column + " / span " + box.width,
                  gridRow: box.row + " / span " + box.height,
                }}
                onClick={event => { if (!editing && animal && box.kind === "case" && !(event.target as HTMLElement).closest("button")) move(animal.id, box.id); }}
                onPointerDown={event => startZoneDrag(event, box)}
                onPointerMove={event => { const next = dragPosition(event, box); if (next) setPreview(next); }}
                onPointerUp={event => finishZoneDrag(event, box)}
                onPointerCancel={() => { dragRef.current = null; setPreview(null); }}
                onLostPointerCapture={() => { dragRef.current = null; setPreview(null); }}
                onDragOver={event => { if (!editing && box.kind === "case") event.preventDefault(); }}
                onDrop={event => { if (!editing && box.kind === "case") { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), box.id); } }}
              >
                {editing && <button type="button" className="absolute left-0.5 top-0.5 z-40 flex h-5 w-6 items-center justify-center rounded border border-slate-400 bg-white text-xs font-bold" aria-label="Gérer cette zone" title="Gérer cette zone" aria-expanded={zoneMenu === box.id} onClick={event => { const rect = event.currentTarget.getBoundingClientRect(); const width = Math.min(240, window.innerWidth - 16); const height = 230; setZoneMenuPosition({ left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)), top: rect.bottom + height + 8 <= window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - height) }); setZoneMenu(zoneMenu === box.id ? null : box.id); setZoneDelete(null); setZoneEdit(null); }}>⋯</button>}
                {box.kind === "couloir" && <h3 className="flex h-full items-center justify-center text-xs font-black uppercase tracking-wide" style={{ writingMode: "vertical-rl" }}>Couloir central</h3>}
                {box.kind === "case" && <>
                  <div className={"relative z-10 rounded bg-white/70 px-1 text-[10px] font-bold leading-tight " + (editing ? "pointer-events-none pl-7 pr-6" : "")}>
                    <div className="flex items-center justify-between gap-1">
                    <span>{occupiedTotal(box)} / {totalCapacity(box)} {box.bull && <span title="Peut accueillir un taureau" aria-label="Peut accueillir un taureau">♉</span>}</span>
                    <button type="button" className={(editing ? "hidden " : "flex ") + "h-5 w-5 shrink-0 items-center justify-center rounded border border-emerald-700/30 bg-white hover:bg-emerald-100"} title="Modifier la capacité" aria-label="Modifier la capacité de cette case" onClick={() => { setCapacityDraft(String(box.capacity)); setBullDraft(box.bull); setCapacityEdit(box.id); setNotice(""); }}>
                      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5 4 4M4 20l4-1 13-13a2.8 2.8 0 0 0-4-4L4 15z"/></svg>
                    </button>
                    </div>
                    <span className={"block font-medium " + (free(box) <= 0 ? "text-red-700" : "")}>{free(box) <= 0 ? "Complet" : free(box) + " libres"}</span>
                  </div>
                </>}
                {box.kind === "veaux" && (editing || !plan.animals.some(item => location(item, plan) === box.id)) && <p className={"rounded bg-white/65 px-1 text-[10px] font-medium leading-tight " + (editing ? "pointer-events-none pl-7 pr-7" : "")}>Coin à veaux</p>}
                {!editing && box.kind !== "couloir" && <div className={"relative z-10 grid grid-cols-[repeat(auto-fit,minmax(36px,1fr))] content-start gap-1 " + (box.kind === "veaux" ? "mt-0" : "mt-1")}>
                  {plan.animals.filter(item => location(item, plan) === box.id).map(item =>
                    <button type="button" key={item.id}
                      className={"min-h-5 rounded px-1 text-xs font-black shadow-sm ring-1 " + categoryInfo[animalCategory(item)].color}
                      draggable
                      aria-label={item.kind + " " + item.id}
                      title={animalDetails(item)}
                      onDragStart={event => event.dataTransfer.setData("text/plain", item.mother ?? item.id)}
                      onClick={event => event.ctrlKey && !item.mother ? setGroup(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id]) : choose(item.mother ?? item.id)}>
                      {item.id}
                    </button>,
                  )}
                </div>}
                {editing && <div data-resize title="Tirer pour modifier la largeur et la longueur" aria-hidden="true" className="absolute bottom-0 right-0 z-50 flex h-5 w-6 cursor-nwse-resize touch-none items-end justify-end rounded-tl border border-slate-500 bg-white/90 p-1 text-slate-700"><svg className="pointer-events-none" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 13L13 3M8 13L13 8M12 13L13 12"/></svg></div>}
              </article>
            ))}
            {editing && preview?.layout?.filter(zone => zone.id !== preview.id).map(zone => {
              const original = building.zones.find(item => item.id === zone.id);
              if (!original || (original.column === zone.column && original.row === zone.row && original.width === zone.width && original.height === zone.height)) return null;
              return <div key={"shift-" + zone.id} aria-hidden="true" className="pointer-events-none relative z-20 rounded border border-dashed border-emerald-600 bg-emerald-200/30" style={{gridColumn: zone.column + " / span " + zone.width, gridRow: zone.row + " / span " + zone.height}} />;
            })}
            {editing && preview && (() => {
              const box = building.zones.find(item => item.id === preview.id);
              if (!box) return null;
              return <div aria-hidden="true" className={"pointer-events-none relative z-30 rounded-md border-2 border-dashed " + (preview.valid ? "border-emerald-700 bg-emerald-300/50" : "border-red-600 bg-red-300/50")} style={{gridColumn: preview.column + " / span " + preview.width, gridRow: preview.row + " / span " + preview.height}} />;
            })()}
          </div>
        </div>
        {editing && zoneMenu && (() => {
          const box = building.zones.find(item => item.id === zoneMenu);
          if (!box) return null;
          const next = building.zones.find(item => item.kind === "case" && item.column === box.column && item.width === box.width && item.row === box.row + box.height && !(item.bull && box.bull));
          return createPortal(<div className="fixed inset-0 z-[100]" onClick={() => setZoneMenu(null)} onKeyDown={event => { if (event.key === "Escape") setZoneMenu(null); }}>
          <div className="fixed w-[240px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] overflow-y-auto rounded-lg border border-slate-300 bg-white p-2 text-sm shadow-xl" style={zoneMenuPosition} onClick={event => event.stopPropagation()}>
            <p className="px-2 py-1 font-semibold">{box.kind === "veaux" ? "Coin à veaux" : box.kind === "couloir" ? "Couloir" : "Box sélectionné"}</p>
            <div className="flex flex-col gap-1">
              <button type="button" className={button} onClick={() => { setZoneEdit(box.id); setZoneMenu(null); }}>Modifier</button>
              {box.kind === "case" && next && <button type="button" className={button} onClick={() => { mergeCases(box.id, next.id); setZoneMenu(null); }}>Fusionner avec le box suivant</button>}
              {box.kind === "case" && box.height >= 2 && <button type="button" className={button} onClick={() => splitCase(box)}>Séparer en deux</button>}
              <button type="button" className={button + " text-red-700"} onClick={() => { setZoneDelete(box.id); setZoneMenu(null); }}>Supprimer</button>
              <button type="button" className={button} onClick={() => setZoneMenu(null)}>Fermer</button>
            </div>
          </div></div>, document.body);
        })()}
        {editing && zoneDelete && (() => {
          const box = building.zones.find(item => item.id === zoneDelete);
          if (!box) return null;
          return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 p-4"><div className="w-full max-w-md rounded-lg border border-red-300 bg-red-50 p-3 text-sm space-y-2" role="alertdialog" aria-label="Confirmer la suppression">
            <p className="font-semibold">{box.kind === "veaux" ? "Supprimer ce coin à veaux ?" : "Supprimer cette zone ?"}</p>
            <p>{box.kind === "veaux" ? "Les veaux resteront associés à leur mère." : "Les animaux concernés retourneront dans la liste à placer. Les éventuels coins à veaux attenants seront aussi supprimés."}</p>
            <button type="button" className={button + " text-red-700"} onClick={() => deleteZone(box)}>Confirmer</button>{" "}
            <button type="button" className={button} onClick={() => setZoneDelete(null)}>Annuler</button>
          </div></div>;
        })()}
        {editing && zoneEdit && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 p-4" role="dialog" aria-label="Modifier la zone"><div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl bg-white p-3">
          {building.zones.filter(box => box.id === zoneEdit).map(box => (
            <fieldset key={box.id} className="space-y-2 rounded-lg border border-slate-300 p-3">
              <legend className="px-1 font-medium">{box.kind === "case" ? "Case " + (building.zones.filter(item => item.kind === "case").indexOf(box) + 1) : box.kind === "veaux" ? "Coin à veaux" : box.name}</legend>
              
              <div className="grid grid-cols-2 gap-2">
                {([
                  ["column", "Colonne", gridColumns + 1 - box.width], ["row", "Rangée", 100],
                  ["width", "Largeur", gridColumns + 1 - box.column], ["height", "Hauteur", 20],
                ] as const).map(([field, label, max]) =>
                  <label key={field}>{label} <input className={input} type="number" min={1} max={max} value={box[field]}
                    onChange={event => {
                      const value = Number(event.target.value);
                      if (Number.isInteger(value) && value >= 1 && value <= max) {
                        const next = { ...box, [field]: value };
                        if (canPlace(box, next.column, next.row, next.width, next.height)) editZone(box.id, { [field]: value });
                        else setNotice("Cette modification ferait chevaucher deux zones.");
                      }
                    }} /></label>,
                )}
              </div>
              {box.kind === "case" && <>
                <label className="block">Places ordinaires <input className={input} type="number" min={0} value={box.capacity} onChange={event => {
                  const value = Number(event.target.value);
                  if (Number.isSafeInteger(value) && value >= 0 && value + Number(box.bull) >= occupiedTotal(box)) editZone(box.id, { capacity: value });
                }} /></label>
                {building.zones.some(next => next.kind === "case" && next.column === box.column &&
                  next.width === box.width && next.row === box.row + box.height) && (
                  <button type="button" className={button} onClick={() => mergeCases(box.id,
                    building.zones.find(next => next.kind === "case" && next.column === box.column &&
                      next.width === box.width && next.row === box.row + box.height)!.id)}>
                    Fusionner avec la case suivante
                  </button>
                )}
                <label className="flex gap-2"><input type="checkbox" checked={box.bull} disabled={box.bull && (count(box.id, "Taureau") > 0 || occupiedTotal(box) > box.capacity)}
                  onChange={event => editZone(box.id, { bull: event.target.checked })} /> Ajouter 1 place polyvalente (taureau ou vache)</label>
              </>}
              {box.kind === "veaux" && <label className="block">Case attenante
                <select className={input} value={box.parent} onChange={event => editZone(box.id, { parent: event.target.value })}>
                  {building.zones.filter(item => item.kind === "case" && !building.zones.some(other => other.id !== box.id && other.parent === item.id))
                    .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>}
            <button type="button" className={button} onClick={() => setZoneEdit(null)}>Terminer</button>
            </fieldset>
          ))}
        </div></div>}
      </>}
      </section>
      <aside className={"min-w-0 space-y-2 rounded-xl border border-slate-300 bg-white p-2 lg:sticky lg:top-2 lg:max-h-[calc(100dvh-180px)] lg:overflow-y-auto " + (widePlan ? "hidden" : "")} onDragOver={event => { if (!editing) event.preventDefault(); }} onDrop={event => { if (!editing) { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), reserve); } }}>
      <div className="rounded-lg border-2 border-dashed border-emerald-500 bg-emerald-50 p-2 text-center text-sm font-medium">↩ Glisser ici pour remettre dans la liste</div>
      <p className="text-sm font-medium" role="status">{notice}</p>
      {capacityEdit && (() => {
        const box = building.zones.find(item => item.id === capacityEdit && item.kind === "case");
        if (!box) return null;
        return <form className="space-y-2 rounded-xl border border-emerald-500 bg-emerald-50 p-3" onSubmit={event => { event.preventDefault(); saveCapacity(box); }}>
          <h2 className="font-semibold">Modifier la capacité du box</h2>
          <label className="block">Nombre de places ordinaires
            <input autoFocus className={input} type="number" min={0} step={1} required value={capacityDraft} onChange={event => setCapacityDraft(event.target.value)} />
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={bullDraft} disabled={count(box.id, "Taureau") > 0} onChange={event => setBullDraft(event.target.checked)} /> Ajouter 1 place polyvalente (taureau ou vache)</label>
          <p className="text-sm font-semibold">Capacité totale : {(Number(capacityDraft) || 0) + Number(bullDraft)} places</p>
          <button type="submit" className={button}>Enregistrer</button>{" "}
          <button type="button" className={button} onClick={() => setCapacityEdit(null)}>Annuler</button>
        </form>;
      })()}
      {animal && <div className="flex flex-wrap items-center gap-2 rounded border border-slate-200 p-2 text-xs"><strong>{animal.id}</strong>{animal.place && <button type="button" className={button} onClick={() => move(animal.id, reserve)}>Remettre à placer</button>}<button type="button" className={button} onClick={() => choose("")}>Désélectionner</button></div>}

      <details className="space-y-2"><summary className="cursor-pointer text-xs text-slate-600">＋ Animal fictif</summary>
        <div className="grid gap-2">
          <label>Numéro de boucle
            <input className={input} inputMode="numeric" maxLength={4} value={newNumber}
              onChange={event => setNewNumber(event.target.value)} />
          </label>
          <label>Animal
            <select className={input} value={newKind} onChange={event => setNewKind(event.target.value as Animal["kind"] | "Engraissement")}>
              <option>Vache</option><option value="Engraissement">Vache à l’engraissement</option><option>Génisse</option><option>Taureau</option><option>Veau</option>
            </select>
          </label>
          {newKind === "Veau" && <label>Numéro de sa mère (vide si sevré)
            <input className={input} inputMode="numeric" value={motherNumber}
              onChange={event => setMotherNumber(event.target.value)} />
          </label>}
          <button type="button" className={button} onClick={addAnimal}>Ajouter à la liste</button>
        </div>
      </details>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{onlyUnplaced ? "Animaux à placer" : "Tous les animaux"}</h2>
        <label className="block max-w-sm">Rechercher par boucle
          <input className={input} inputMode="numeric" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">Afficher
          <select className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm" value={listMode} onChange={event => { setListMode(event.target.value as typeof listMode); setGroup([]); }}>
            <option value="terme">Tous · par terme</option>
            <option value="suitees">Femelles suitées</option>
            <option value="nonSuitees">Femelles non suitées</option>
          </select>
        </label>
        {group.length > 0 && <div className="sticky top-0 z-20 flex items-center justify-between gap-1 rounded bg-emerald-50 p-1 text-xs"><span>{group.length} sélectionnés</span><button type="button" className={button} onClick={() => setGroup([])}>Effacer</button></div>}
        {(() => {
          const base = (onlyUnplaced ? available : plan.animals).filter(item => item.id.includes(query.trim()) || plan.animals.some(calf => calf.mother === item.id && calf.id.includes(query.trim()))).filter(item => {
            if (listMode === "terme") return true;
            if (item.kind !== "Vache" && item.kind !== "Génisse") return false;
            const hasCalf = plan.animals.some(calf => calf.mother === item.id);
            return listMode === "suitees" ? hasCalf : !hasCalf;
          });
          const order: AnimalCategory[] = ["depassees", "imminentes", "gestantes", "confirmation", "vides", "engraissement", "sevres", "taureaux"];
          const categories = order.map(key => ({ key, ...categoryInfo[key], items: base.filter(item => animalCategory(item) === key).sort((a,b) => ["depassees", "imminentes", "gestantes"].includes(key) ? (a.due || "").localeCompare(b.due || "") || a.id.localeCompare(b.id) : a.id.localeCompare(b.id)) }));
          if (!categories.some(category => category.items.length > 0)) return <p className="text-sm text-slate-600">Aucun animal correspondant.</p>;
          return categories.filter(category => category.items.length > 0).map(category => <details key={listMode + category.key} open={listMode !== "terme" || ["depassees", "imminentes", "gestantes"].includes(category.key)} className="rounded border border-slate-200">
            <summary className={"cursor-pointer rounded p-1.5 text-xs font-semibold " + category.color}>{category.label} ({category.items.length})</summary><label className="flex items-center gap-2 px-2 py-1 text-xs"><input type="checkbox" checked={category.items.every(item => group.includes(item.id))} onChange={event => {const ids = category.items.map(item => item.id); setGroup(current => event.target.checked ? Array.from(new Set([...current, ...ids])) : current.filter(id => !ids.includes(id)));}}/>Tout sélectionner</label>
            {category.items.map(item => <div key={item.id} draggable onDragStart={event => event.dataTransfer.setData("text/plain", item.id)} className="cursor-grab border-t px-1.5 py-1 text-xs">
              <div className="flex items-center gap-2">
                <input type="checkbox" aria-label={"Sélectionner " + item.id} checked={group.includes(item.id)} onChange={() => setGroup(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current,item.id])}/>
                <button type="button" className={"rounded px-1.5 py-0.5 font-bold ring-1 " + categoryInfo[animalCategory(item)].color} title={animalDetails(item)} onClick={() => choose(item.id)}>{item.id}</button>
                <span className="truncate text-slate-600">{item.kind}</span>{plan.animals.some(calf => calf.mother === item.id) && <span title="Suitée" className="font-bold text-amber-800">S</span>}{item.due && <span className="ml-auto whitespace-nowrap text-slate-600">{item.due.split("-").slice(1).reverse().join("/")}</span>}
              </div>
              {(!onlyUnplaced || item.age) && <div className="pl-5 text-slate-600">{!onlyUnplaced && positionLabel(item)} {item.age}</div>}
              {plan.animals.filter(calf => calf.mother === item.id).map(calf => <div key={calf.id} className="ml-5 mt-1 flex flex-wrap items-center gap-1 rounded border-l-2 border-amber-500 bg-amber-100 px-2 py-1 text-amber-950" title={animalDetails(calf)}><span aria-hidden="true">↳</span><span className="font-semibold">{calf.id}</span><span>· {calf.age || "Âge inconnu"}</span></div>)}
            </div>)}
          </details>);
        })()}
      </section>
      </aside>
      </div>
      <CalfMascot />
    </main>
  );
}
