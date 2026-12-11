"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cleanBuyerName, parseTicketValue, type SaleTicket, type TicketMode } from "@/lib/sale-tickets";

const style = "min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base";
const primary = "min-h-11 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-50";
const dateFr = (date: string) => date.split("-").reverse().join("/");
const value = (n: number | null) => n === null ? "" : String(n).replace(".", ",");
const missing = (ticket: SaleTicket) => ({
  poids: ticket.lignes.filter(l => l.poids === null).length,
  prix: ticket.lignes.filter(l => l.prix === null).length,
});

type Animal = { id: string; nutrav: string; nobovi: string | null };
export default function TicketsVente({ tickets, marchands, animaux }: { tickets: SaleTicket[]; marchands: string[]; animaux: Animal[] }) {
  const router = useRouter();
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<Animal[]>([]);
  const [addId, setAddId] = useState("");
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [merchant, setMerchant] = useState("");
  const [selected, setSelected] = useState<SaleTicket | null>(null);
  const [edited, setEdited] = useState<Record<string, { poids: string; prix: string }>>({});
  const [showCommon, setShowCommon] = useState(false);
  const [common, setCommon] = useState<Partial<Record<TicketMode, string>>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  function open(t: SaleTicket) {
    setSelected(t);
    setDate(t.date);
    setRemoved([]); setAdded([]); setAddId("");
    setMerchant(t.mixedMerchants ? "" : t.merchant ?? "");
    setEdited(Object.fromEntries(t.lignes.map(l => [l.id, { poids: value(l.poids), prix: value(l.prix) }])));
    setCommon({});
    setShowCommon(false);
    setError("");
    setNotice("");
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!selected || pending) return;
    const membersChanged = removed.length > 0 || added.length > 0;
    setError("");
    const dateChanged = date !== selected.date;
    const name = cleanBuyerName(merchant);
    const changeName = name !== (selected.mixedMerchants ? "" : selected.merchant ?? "");
    if (changeName && !name) { setError("Choisis un marchand ou laisse le nom actuel."); return; }
    const lignes: Array<{ id: string; version: string; poids?: string; prix?: string }> = [];
    for (const l of selected.lignes) {
      const row = edited[l.id];
      const changes: typeof lignes[number] = { id: l.id, version: l.version };
      for (const champ of (removed.includes(l.id) ? [] : ["poids", "prix"] as const)) {
        const typed = row[champ].trim();
        if (typed === value(l[champ])) continue;
        if (parseTicketValue(typed, champ) === null) {
          setError(`Animal ${l.numero} : saisis un ${champ} valide. Une donnée déjà enregistrée ne peut pas être effacée ici.`);
          return;
        }
        changes[champ] = typed;
      }
      if (membersChanged || dateChanged || changeName || changes.poids !== undefined || changes.prix !== undefined) lignes.push(changes);
    }
    const ajoutes = [];
    for (const a of added) {
      const row = edited[a.id];
      if ((row.poids && parseTicketValue(row.poids, "poids") === null) || (row.prix && parseTicketValue(row.prix, "prix") === null)) {
        setError(`Animal ${a.nutrav} : vérifie le poids et le prix.`);
        return;
      }
      ajoutes.push({ id:a.id, poids:row.poids || undefined, prix:row.prix || undefined });
    }
    if (membersChanged && !window.confirm(`Enregistrer la composition du lot ? ${added.length} animal(aux) à sortir et ${removed.length} à remettre dans le troupeau.`)) return;
    if (!lignes.length) { setSelected(null); return; }
    setPending(true);
    try {
      const response = await fetch("/api/sorties/tickets", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: selected.key, lignes, ...(changeName ? { marchand: name } : {}), ...(dateChanged ? { date } : {}), ...(membersChanged ? { retires: removed, ajoutes } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible d’enregistrer le ticket.");
      setSelected(null);
      setNotice("Ticket enregistré.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d’enregistrer le ticket.");
    } finally { setPending(false); }
  }

  const visible = tickets.filter(t => t.lignes.some(l => l.numero.includes(query.trim())));
  const pendingTickets = visible.filter(t => { const m = missing(t); return !t.merchant || t.mixedMerchants || m.poids + m.prix > 0; });
  const completeTickets = visible.filter(t => { const m = missing(t); return !!t.merchant && !t.mixedMerchants && m.poids + m.prix === 0; });

  function renderTicket(t: SaleTicket) {
    const m = missing(t);
    const title = `Vente du ${dateFr(t.date)} · ${t.lignes.length === 1 ? `n° ${t.lignes[0].numero}` : `${t.lignes.length} animaux`}`;
    const sexes = (["F", "M", "?"] as const).map(sexe => {
      const numeros = t.lignes.filter(l => sexe === "?" ? l.sexe !== "M" && l.sexe !== "F" : l.sexe === sexe).map(l => l.numero);
      const n = numeros.length;
      const label = sexe === "F" ? (n === 1 ? "femelle" : "femelles") : sexe === "M" ? (n === 1 ? "mâle" : "mâles") : "sexe non renseigné";
      return { sexe, numeros, label };
    });
    const detail = [
      !t.merchant || t.mixedMerchants ? "Marchand à vérifier" : "",
      m.poids ? `${m.poids} poids manquant${m.poids > 1 ? "s" : ""}` : "",
      m.prix ? `${m.prix} prix manquant${m.prix > 1 ? "s" : ""}` : "",
    ].filter(Boolean).join(" · ");
    return <button key={t.key} type="button" onClick={() => open(t)}
      className="flex min-h-14 w-full items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-left">
      <span className="min-w-0">
        {t.merchant && !t.mixedMerchants && <strong className="block text-lg">{t.merchant}</strong>}
        <strong className="block">{title}</strong>
        {sexes.filter(g => g.numeros.length > 0).map(g => <span className="block text-sm text-gray-700" key={g.sexe}>{g.numeros.length} {g.label} : {g.numeros.join(", ")}</span>)}
        {detail && <span className="block text-sm text-amber-900">À compléter : {detail}</span>}
      </span>
      <span className="shrink-0 text-sm font-semibold text-green-800">Ouvrir →</span>
    </button>;
  }

  return <section id="tickets-vente" aria-labelledby="titre-tickets" className="scroll-mt-24 space-y-3 rounded-xl bg-white p-3 shadow">
    <h3 id="titre-tickets" className="font-bold text-gray-900">Tickets de vente</h3>
    {!selected && <label className="block text-sm font-semibold">Rechercher un animal dans les tickets<input className={style} type="search" inputMode="numeric" placeholder="Numéro de travail" value={query} onChange={e => setQuery(e.target.value)} /></label>}
    {notice && <p role="status" className="text-sm font-semibold text-green-800">{notice}</p>}
    {selected ? <form onSubmit={save} onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement && !e.nativeEvent.isComposing) e.preventDefault(); }} aria-label="Modifier le ticket" className="space-y-3 rounded-lg border border-green-200 p-2 sm:p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold">{selected.merchant ?? "Marchand non renseigné"} · {dateFr(selected.date)}</h4>
        <button type="button" disabled={pending} className="min-h-11 rounded-lg bg-gray-100 px-4 font-bold text-gray-800" onClick={() => setSelected(null)}>Fermer</button>
      </div>
      <fieldset disabled={pending} className="space-y-2">
        <label className="block text-sm font-semibold">Date de vente<input className={style} type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="block text-sm font-semibold">Marchand du lot
          <input className={style} value={merchant} maxLength={120} list="marchands-ticket" onChange={e => setMerchant(e.target.value)} />
        </label>
        <datalist id="marchands-ticket">{marchands.map(nom => <option key={nom} value={nom} />)}</datalist>
        {selected.mixedMerchants && <p className="text-sm text-amber-900">Ce lot contient plusieurs libellés de marchand. Choisis celui à appliquer au lot, ou laisse vide pour ne rien changer.</p>}

        <div className="rounded-lg bg-green-50 px-2">
          <button type="button" className="min-h-11 text-sm font-semibold text-green-900" aria-expanded={showCommon}
            onClick={() => setShowCommon(!showCommon)}>Appliquer un prix commun</button>
          {showCommon && [...new Set(selected.lignes.map(l => l.mode))].map(mode => <div key={mode} className="mt-2 flex items-end gap-2">
            <label className="min-w-0 flex-1 text-xs font-semibold">Prix commun (€/kg {mode === "VIF" ? "vif" : "carcasse"})
              <input inputMode="decimal" className={style} value={common[mode] ?? ""} onChange={e => setCommon({ ...common, [mode]: e.target.value })} />
            </label>
            <button type="button" className={primary} disabled={parseTicketValue(common[mode], "prix") === null}
              onClick={() => {
                const remplissables = [...selected.lignes.filter(l => l.mode === mode && !removed.includes(l.id)), ...added.filter(() => selected.lignes[0]?.mode === mode)];
                setEdited({ ...edited, ...Object.fromEntries(remplissables.map(l => [l.id, { ...edited[l.id], prix: common[mode]! }])) });
                setNotice(remplissables.length ? "Prix reporté. Tu peux ensuite corriger une ligne avant d’enregistrer." : "Aucune ligne de ce type.");
              }}>Appliquer au lot</button>
          </div>)}
        </div>
        <div className="grid grid-cols-[minmax(2.6rem,0.8fr)_1fr_1fr_auto] gap-2 px-1 text-xs font-bold text-gray-600">
          <span>Animal</span><span>Poids (kg)</span><span>Prix (€/kg)</span><span></span>
        </div>
        {[...selected.lignes.filter(l => !removed.includes(l.id)), ...added.map(a => ({ id:a.id, numero:a.nutrav, mode:selected.lignes[0].mode }))].map(l => <div key={l.id} className="grid grid-cols-[minmax(2.6rem,0.8fr)_1fr_1fr_auto] items-center gap-2 border-t px-1 py-1.5">
          <span className="min-w-0"><strong className="block">{l.numero}</strong><span className="block truncate text-xs text-gray-600">{l.mode === "VIF" ? "Vif" : "Carcasse"}</span></span>
          {(["poids", "prix"] as const).map(champ =>
            <input key={champ} aria-label={`${champ === "poids" ? "Poids" : "Prix"} de l’animal ${l.numero}`} className={style} inputMode="decimal"
              placeholder="—" value={edited[l.id][champ]}
              onChange={e => setEdited({ ...edited, [l.id]: { ...edited[l.id], [champ]: e.target.value } })} />)}
          <button type="button" className="min-h-11 rounded-lg bg-red-50 px-3 font-semibold text-red-900 disabled:opacity-40"
            aria-label={`Retirer le n° ${l.numero}`}
            disabled={selected.lignes.length - removed.length + added.length === 1}
            onClick={() => added.some(a=>a.id===l.id) ? setAdded(added.filter(a=>a.id!==l.id)) : setRemoved([...removed,l.id])}>×</button>
        </div>)}
        {removed.map(id => <button key={id} type="button" className="block min-h-11 text-sm text-green-900 underline" onClick={()=>setRemoved(removed.filter(x=>x!==id))}>Garder finalement le n° {selected.lignes.find(l=>l.id===id)?.numero}</button>)}
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-32 flex-1 text-sm font-semibold">Ajouter un animal
            <select className={style} value={addId} onChange={e=>setAddId(e.target.value)}>
              <option value="">Choisir un animal actif</option>
              {animaux.filter(a=>!added.some(x=>x.id===a.id)).map(a=><option key={a.id} value={a.id}>{a.nutrav}{a.nobovi ? ` · ${a.nobovi}` : ""}</option>)}
            </select>
          </label>
          <button className={primary} type="button" disabled={!addId} onClick={()=>{
            const a=animaux.find(x=>x.id===addId); if(!a)return;
            setAdded([...added,a]);setEdited({...edited,[a.id]:{poids:"",prix:""}});setAddId("");
          }}>Ajouter au lot</button>
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <div className="flex justify-end border-t bg-white py-2">
        <button className={primary} type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le ticket"}</button>
      </div>
    </form> : <>
      {tickets.length > 0 && !visible.length && <p className="text-sm text-gray-600">Aucun ticket pour ce numéro.</p>}
      {!tickets.length && <p className="text-sm text-gray-600">Aucune vente enregistrée pour cette année.</p>}
      {pendingTickets.length > 0 && <div className="space-y-2">
        <h4 className="text-sm font-semibold text-amber-900">À compléter ({pendingTickets.length})</h4>
        {pendingTickets.map(renderTicket)}
      </div>}
      {completeTickets.length > 0 && <details open={query.trim() ? true : undefined} className="space-y-2">
        <summary className="cursor-pointer py-2 text-sm font-semibold text-green-900">Ventes complètes ({completeTickets.length})</summary>
        {completeTickets.map(renderTicket)}
      </details>}
    </>}
  </section>;
}
