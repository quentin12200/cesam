"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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

type Building = { id: string; name: string; zones: Zone[] };
type Animal = { id: string; kind: "Vache" | "Taureau" | "Veau"; place?: string; mother?: string; age?: string };
type Plan = { buildings: Building[]; animals: Animal[] };

const pasture = "pre";
const storageKey = "cesam-stabulation-demo-v2";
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
    { id: "1001", kind: "Vache", place: "a" },
    { id: "1002", kind: "Vache" },
    { id: "1003", kind: "Vache", place: pasture },
    { id: "2001", kind: "Taureau", place: "a" },
    { id: "3001", kind: "Veau", mother: "1001", age: "2 mois" },
    { id: "3002", kind: "Veau", mother: "1002", age: "3 semaines" },
  ],
};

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
  if (place === pasture) return place;
  const building = plan.buildings.find(item => item.zones.some(box => box.id === place && box.kind === "case"));
  return animal.mother ? building?.zones.find(box => box.kind === "veaux" && box.parent === place)?.id ?? place : place;
}

export default function Stabulation() {
  const [plan, setPlan] = useState(initial);
  const [ready, setReady] = useState(false);
  const [buildingId, setBuildingId] = useState("nord");
  const [editing, setEditing] = useState(false);
  const [viewInVolume, setViewInVolume] = useState(true);
  const [onlyUnplaced, setOnlyUnplaced] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [destination, setDestination] = useState("");
  const [notice, setNotice] = useState("");
  const [newNumber, setNewNumber] = useState("");
  const [newKind, setNewKind] = useState<Animal["kind"]>("Vache");
  const [motherNumber, setMotherNumber] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setPlan(mergeSavedLeftCases(JSON.parse(saved)));
    } catch { /* The demo can run without browser storage. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(plan)); } catch { /* Storage is optional. */ }
  }, [plan, ready]);

  const building = plan.buildings.find(item => item.id === buildingId) ?? plan.buildings[0];
  const zones = plan.buildings.flatMap(item => item.zones);
  const unplaced = plan.animals.filter(animal => !location(animal, plan));
  const animal = plan.animals.find(item => item.id === selected);
  const count = (id: string, kind: Animal["kind"]) => plan.animals.filter(item => item.kind === kind && !item.mother && item.place === id).length;
  const free = (box: Zone) => Math.max(0, box.capacity - count(box.id, "Vache") - count(box.id, "Veau"));
  const button = "rounded-lg border border-slate-400 px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50";
  const input = "w-full rounded-lg border border-slate-400 bg-white px-2 py-2";

  function editZone(id: string, changes: Partial<Zone>) {
    setPlan(current => ({ ...current, buildings: current.buildings.map(item =>
      item.id === building.id ? { ...item, zones: item.zones.map(box => box.id === id ? { ...box, ...changes } : box) } : item,
    ) }));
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
    if (newKind === "Veau" && !mother) {
      setNotice("Choisis d’abord une vache présente dans la liste comme mère.");
      return;
    }
    setPlan(current => ({ ...current, animals: [...current.animals, {
      id, kind: newKind, ...(newKind === "Veau" ? { mother: mother!.id } : {}),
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
    setDestination("");
    setNotice("");
  }

  function move(animalId: string, target: string) {
    const moving = plan.animals.find(item => item.id === animalId);
    if (!moving || moving.mother || moving.place === target) return;
    const box = zones.find(item => item.id === target && item.kind === "case");
    if (target !== pasture && !box) return;
    if (box && moving.kind === "Taureau" && (!box.bull || count(box.id, "Taureau"))) {
      setNotice("Cette case n’a pas de place taureau libre.");
      return;
    }
    if (box && moving.kind !== "Taureau" && free(box) === 0) {
      setNotice("Cette case est pleine.");
      return;
    }
    setPlan(current => ({ ...current, animals: current.animals.map(item =>
      item.id === moving.id ? { ...item, place: target } : item,
    ) }));
    setSelected("");
    setDestination("");
    setNotice(box ? "Animal déplacé dans la case sélectionnée." : "Animal placé au pré.");
  }

  function positionLabel(item: Animal) {
    const id = location(item, plan);
    const site = plan.buildings.find(site => site.zones.some(box => box.id === id));
    return id === pasture ? "Au pré" : site ? site.name + " · " + (site.zones.find(box => box.id === id)?.kind === "veaux" ? "Coin à veaux" : "Case " + (site.zones.filter(box => box.kind === "case").findIndex(box => box.id === id) + 1)) : "À placer";
  }

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-3 py-6 text-slate-900">
      <Link href="/" className="text-sm underline">Retour à CESAM</Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Mes bâtiments</h1>
        <p className="text-sm">Essai Labo · animaux fictifs · plan enregistré sur cet appareil</p>
        <p className="text-lg font-medium" aria-live="polite">
          {unplaced.length ? (plan.animals.length - unplaced.length) + " animaux localisés sur " + plan.animals.length : "Tous les animaux sont localisés"}
        </p>
        <button type="button" className={button} aria-pressed={onlyUnplaced} onClick={() => setOnlyUnplaced(!onlyUnplaced)}>
          {onlyUnplaced ? "Voir tous les animaux" : "Voir les " + unplaced.length + " à placer"}
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {plan.buildings.map(site => {
          const cases = site.zones.filter(box => box.kind === "case");
          const calves = plan.animals.filter(item => item.mother && site.zones.some(box => box.id === location(item, plan))).length;
          return (
            <button type="button" key={site.id} aria-pressed={site.id === building.id}
              className={button + " text-left " + (site.id === building.id ? "bg-emerald-100" : "bg-white")}
              onClick={() => setBuildingId(site.id)}>
              <strong className="block text-base">{site.name}</strong>
              {cases.reduce((sum, box) => sum + free(box), 0)} places libres · {cases.filter(box => box.bull && !count(box.id, "Taureau")).length} places taureau libres · {calves} veaux à la mère
            </button>
          );
        })}
      </div>

      <section className="space-y-3" aria-label="Plan">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} aria-pressed={editing} onClick={() => setEditing(!editing)}>
            {editing ? "Terminer la modification" : "Modifier le plan"}
          </button>
          {editing && <>
            <button type="button" className={button} onClick={() => {
              const site = { id: crypto.randomUUID(), name: "Nouveau bâtiment", zones: [] };
              setPlan(current => ({ ...current, buildings: [...current.buildings, site] }));
              setBuildingId(site.id);
            }}>Ajouter un bâtiment</button>
            <button type="button" className={button} onClick={() => addZone("case")}>Ajouter une case</button>
            <button type="button" className={button} onClick={() => addZone("couloir")}>Ajouter un couloir</button>
            <button type="button" className={button} onClick={() => addZone("veaux")}>Ajouter un coin à veaux</button>
          </>}
        </div>
        {editing && <label className="block max-w-sm">Nom du bâtiment
          <input className={input} value={building.name} onChange={event => {
            const name = event.target.value;
            setPlan(current => ({ ...current, buildings: current.buildings.map(site => site.id === building.id ? { ...site, name } : site) }));
          }} />
        </label>}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-emerald-950">Ton bâtiment en volume</h2>
            <p className="text-sm text-slate-600">Deux rangées de cases séparées par le couloir central. Fais glisser le plan sur téléphone.</p>
          </div>
          <button type="button" className={button} aria-pressed={!viewInVolume}
            onClick={() => setViewInVolume(current => !current)}>
            {viewInVolume ? "Passer en vue à plat" : "Revenir à la vue en volume"}
          </button>
        </div>
        <div className="overflow-x-auto overflow-y-hidden rounded-2xl border border-[#c4d7cf] bg-[#edf4ed] px-4 py-8 shadow-inner sm:px-8 sm:py-12">
          <div
            className="mx-auto grid min-w-[610px] max-w-[820px] grid-cols-7 gap-x-3 gap-y-1 transition-transform duration-300 sm:gap-x-5"
            style={{
              gridTemplateRows: "repeat(" + Math.max(10, ...building.zones.map(box => box.row + box.height - 1)) + ", 60px)",
              perspective: "1100px",
              transformStyle: "preserve-3d",
              transform: viewInVolume ? "perspective(1100px) rotateX(27deg) rotateZ(-3deg) scale(0.94)" : "none",
              transformOrigin: "center center",
            }}
          >
            {building.zones.map(box => (
              <article key={box.id}
                className={"relative min-w-0 rounded-lg p-2.5 " + (
                  box.kind === "couloir" ? "border border-[#abc7c3] bg-[#bdd4d0] text-[#315d59]" :
                  box.kind === "veaux" ? "border-2 border-[#bca96b] bg-[#efe6c6] text-[#3a4e47] shadow-[0_6px_0_#c7b985]" :
                  "border-2 border-[#487570] bg-[#c4e0db] text-[#194e4a] shadow-[0_8px_0_#86ada8,0_14px_12px_#8aa8a38c]"
                )}
                style={{
                  gridColumn: box.column + " / span " + box.width,
                  gridRow: box.row + " / span " + box.height,
                  transform: viewInVolume && box.kind !== "couloir" ? "translateZ(12px)" : undefined,
                }}
                onDragOver={event => { if (!editing && box.kind === "case") event.preventDefault(); }}
                onDrop={event => { if (!editing && box.kind === "case") { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), box.id); } }}
              >
                {box.kind === "couloir" && <h3 className="flex h-full items-center justify-center text-xs font-black uppercase tracking-wide" style={{ writingMode: "vertical-rl" }}>Couloir central</h3>}
                {box.kind === "case" && <>
                  {viewInVolume && <div aria-hidden="true" className="pointer-events-none absolute -left-1 -right-1 -top-2 h-1.5 rounded-full bg-[#416a66] shadow-[0_5px_0_#416a66,0_10px_0_#416a66]" />}
                  <p className="relative z-10 rounded-lg bg-white/70 px-2 py-1 text-[12px] font-bold leading-tight">
                    Capacité · {count(box.id, "Vache") + count(box.id, "Veau")} / {box.capacity}
                    <span className="block font-medium">{free(box)} places libres{box.bull && " · Taureau " + count(box.id, "Taureau") + "/1"}</span>
                  </p>
                </>}
                {box.kind === "veaux" && <p className="rounded-md bg-white/65 px-2 py-1 text-xs font-bold">Coin à veaux</p>}
                {!editing && box.kind !== "couloir" && <div className="relative z-10 mt-2 grid grid-cols-3 content-start gap-1">
                  {plan.animals.filter(item => location(item, plan) === box.id).map(item =>
                    <button type="button" key={item.id}
                      className={"min-h-8 rounded-md px-1 text-xs font-black shadow-sm ring-1 " + (item.kind === "Veau" ? "bg-[#f6dc91] text-[#435955] ring-[#dbc477]" : item.kind === "Taureau" ? "bg-[#58918a] text-white ring-[#3e706b]" : "bg-[#9cd2ca] text-[#184944] ring-[#78b9af]")}
                      draggable={!item.mother}
                      aria-label={item.kind + " " + item.id}
                      title={item.mother ? "Mère " + item.mother + " · " + item.age : item.kind}
                      onDragStart={event => event.dataTransfer.setData("text/plain", item.id)}
                      onClick={() => item.mother ? setNotice("Veau " + item.id + " · " + item.age + " · mère " + item.mother) : choose(item.id)}>
                      {item.id}
                    </button>,
                  )}
                </div>}
                {viewInVolume && box.kind === "case" && <div aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -left-1 -right-1 h-1.5 rounded-full bg-[#416a66] shadow-[0_-5px_0_#416a66,0_-10px_0_#416a66]" />}
              </article>
            ))}
          </div>
        </div>
        {editing && <div className="grid gap-3 sm:grid-cols-2">
          {building.zones.map(box => (
            <fieldset key={box.id} className="space-y-2 rounded-lg border border-slate-300 p-3">
              <legend className="px-1 font-medium">{box.kind === "case" ? "Case " + (building.zones.filter(item => item.kind === "case").indexOf(box) + 1) : box.kind === "veaux" ? "Coin à veaux" : box.name}</legend>
              
              <div className="grid grid-cols-2 gap-2">
                {([
                  ["column", "Colonne", 7 - box.width], ["row", "Rangée", 100],
                  ["width", "Largeur", 7 - box.column], ["height", "Hauteur", 20],
                ] as const).map(([field, label, max]) =>
                  <label key={field}>{label} <input className={input} type="number" min={1} max={max} value={box[field]}
                    onChange={event => {
                      const value = Number(event.target.value);
                      if (value >= 1 && value <= max) editZone(box.id, { [field]: value });
                    }} /></label>,
                )}
              </div>
              {box.kind === "case" && <>
                <label className="block">Places ordinaires <input className={input} type="number" min={0} value={box.capacity} onChange={event => {
                  const value = Number(event.target.value);
                  if (value >= count(box.id, "Vache") + count(box.id, "Veau")) editZone(box.id, { capacity: value });
                }} /></label>
                {building.zones.some(next => next.kind === "case" && next.column === box.column &&
                  next.width === box.width && next.row === box.row + box.height) && (
                  <button type="button" className={button} onClick={() => mergeCases(box.id,
                    building.zones.find(next => next.kind === "case" && next.column === box.column &&
                      next.width === box.width && next.row === box.row + box.height)!.id)}>
                    Fusionner avec la case suivante
                  </button>
                )}
                <label className="flex gap-2"><input type="checkbox" checked={box.bull} disabled={count(box.id, "Taureau") > 0}
                  onChange={event => editZone(box.id, { bull: event.target.checked })} /> Réserver 1 place taureau</label>
              </>}
              {box.kind === "veaux" && <label className="block">Case attenante
                <select className={input} value={box.parent} onChange={event => editZone(box.id, { parent: event.target.value })}>
                  {building.zones.filter(item => item.kind === "case" && !building.zones.some(other => other.id !== box.id && other.parent === item.id))
                    .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>}
            </fieldset>
          ))}
        </div>}
      </section>

      <p className="text-sm font-medium" role="status">{notice}</p>
      {animal && <section className="space-y-2 rounded-xl border border-emerald-500 bg-white p-3" aria-label="Déplacer un animal">
        <h2 className="font-semibold">Déplacer {animal.kind.toLowerCase()} {animal.id}</h2>
        {plan.animals.some(item => item.mother === animal.id) && <p>Son veau suit le déplacement.</p>}
        <label className="block">Destination
          <select className={input} value={destination} onChange={event => setDestination(event.target.value)}>
            <option value="">Choisir une destination</option>
            <option value={pasture} disabled={animal.place === pasture}>Au pré</option>
            {plan.buildings.map(site => <optgroup label={site.name} key={site.id}>
              {site.zones.filter(box => box.kind === "case").map(box =>
                <option key={box.id} value={box.id} disabled={animal.place === box.id || (animal.kind === "Taureau" ? !box.bull || count(box.id, "Taureau") > 0 : free(box) === 0)}>
                  {box.name || "Case " + (site.zones.filter(item => item.kind === "case").indexOf(box) + 1)} · {animal.kind === "Taureau" ? Number(box.bull && !count(box.id, "Taureau")) + " place taureau libre" : free(box) + " places libres"}
                </option>,
              )}
            </optgroup>)}
          </select>
        </label>
        <button type="button" className={button} disabled={!destination} onClick={() => move(animal.id, destination)}>Valider le déplacement</button>{" "}
        <button type="button" className={button} onClick={() => choose("")}>Annuler</button>
      </section>}

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Ajouter un animal fictif</h2>
        <div className="grid gap-2 sm:grid-cols-4">
          <label>Numéro de boucle
            <input className={input} inputMode="numeric" maxLength={4} value={newNumber}
              onChange={event => setNewNumber(event.target.value)} />
          </label>
          <label>Animal
            <select className={input} value={newKind} onChange={event => setNewKind(event.target.value as Animal["kind"])}>
              <option>Vache</option><option>Taureau</option><option>Veau</option>
            </select>
          </label>
          {newKind === "Veau" && <label>Numéro de sa mère
            <input className={input} inputMode="numeric" value={motherNumber}
              onChange={event => setMotherNumber(event.target.value)} />
          </label>}
          <button type="button" className={button} onClick={addAnimal}>Ajouter à la liste</button>
        </div>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">{onlyUnplaced ? "Animaux à placer" : "Animaux"}</h2>
        <label className="block max-w-sm">Rechercher par boucle
          <input className={input} inputMode="numeric" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <ul className="divide-y rounded-xl border border-slate-300 bg-white">
          {(onlyUnplaced ? unplaced : plan.animals).filter(item => item.id.includes(query.trim())).map(item => (
            <li className="flex flex-wrap items-center justify-between gap-2 p-2" key={item.id}>
              <span><strong>{item.id}</strong> · {item.kind} · {positionLabel(item)}{item.mother && " · mère " + item.mother + " · " + item.age}</span>
              <button type="button" className={button} onClick={() => choose(item.mother ?? item.id)}>
                {item.mother ? "Déplacer la mère" : item.place ? "Déplacer" : "Placer"}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
