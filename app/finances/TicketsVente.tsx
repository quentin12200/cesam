"use client";

import Link from "next/link";
import { billedSummary, billedRecordFits, billedValuesByAnimal, saleTicketSummary, ticketTotals, type BilledGroup } from "@/lib/sale-ticket-summary";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cleanBuyerName, parseTicketValue, type SaleTicket, type TicketMode } from "@/lib/sale-tickets";

const style = "min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base";
const compactField = `${style} sm:min-h-9`;
const animalColumns = "grid grid-cols-[minmax(2.6rem,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-x-2 px-1 sm:grid-cols-[minmax(2.6rem,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem]";
const primary = "min-h-11 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-50";
const dateFr = (date: string) => date.split("-").reverse().join("/");
const value = (n: number | null) => n === null ? "" : String(n).replace(".", ",");
const missing = (ticket: DisplayTicket) => {
  const applies = (l:SaleTicket["lignes"][number]) => !ticket.billedStale &&
    ticket.billed?.find(r=>r.key===`lot-${l.mode}` || r.key===`${l.sexe}-${l.mode}`);
  return {
    poids: ticket.lignes.filter(l => l.poids === null && !applies(l)).length,
    prix: ticket.lignes.filter(l => l.prix === null && !applies(l)).length +
      (!ticket.billedStale ? (ticket.billed??[]).filter(r=>r.prix===null).length : 0),
  };
};

type DisplayTicket = SaleTicket & { billed?:BilledGroup[]; billedStale?:boolean };
type BilledDraft = Record<string,{poids:string;prix:string}>;
type Animal = { id: string; nutrav: string; nobovi: string | null; sexbov: string | null };
const sexes = ["M", "F", "?"] as const;
const sexOf = (s: string | null) => s === "M" || s === "F" ? s : "?";
const sexLabel = { M:"Mâles", F:"Femelles", "?":"Sexe non renseigné" };
const kg = new Intl.NumberFormat("fr-FR", {maximumFractionDigits:2});
const pricePerKg = new Intl.NumberFormat("fr-FR", {minimumFractionDigits:2,maximumFractionDigits:2});
const eur = new Intl.NumberFormat("fr-FR", {style:"currency",currency:"EUR"});
const numOrder = (a: {numero:string}, b:{numero:string}) => a.numero.localeCompare(b.numero,"fr",{numeric:true});
function Summary({lines}: {lines: {poids:number|null; prix:number|null}[]}) {
  const s = saleTicketSummary(lines);
  return <p className="text-sm text-gray-800">
    {s.weighed ? <>{s.weighed < s.count ? `Poids saisis (${s.weighed}/${s.count}) : ` : "Poids total : "}{kg.format(s.totalKg)} kg · {kg.format(s.averageKg!)} kg en moyenne</> : "Poids non renseignés"}
    {s.priced > 0 && <> · {s.priced < s.count ? `Montant saisi (${s.priced}/${s.count}) : ` : "Total : "}{eur.format(s.totalHT)} HT · {eur.format(s.weightedPrice!)}/kg en moyenne</>}
  </p>;
}
export default function TicketsVente({ tickets, marchands, animaux }: { tickets: DisplayTicket[]; marchands: string[]; animaux: Animal[] }) {
  const router = useRouter();
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<Animal[]>([]);
  const [addId, setAddId] = useState("");
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [merchant, setMerchant] = useState("");
  const [customMerchant, setCustomMerchant] = useState(false);
  const [selected, setSelected] = useState<DisplayTicket | null>(null);
  const [edited, setEdited] = useState<Record<string, { poids: string; prix: string }>>({});
  const [billed, setBilled] = useState<BilledDraft>({});
  const [billedChanged, setBilledChanged] = useState(false);
  const [common, setCommon] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  function open(t: DisplayTicket) {
    setSelected(t);
    setDate(t.date);
    setRemoved([]); setAdded([]); setAddId("");
    setMerchant(t.mixedMerchants ? "" : t.merchant ?? "");
    setCustomMerchant(false);
    setEdited(Object.fromEntries(t.lignes.map(l => [l.id, { poids: value(l.poids), prix: value(l.prix) }])));
    setCommon({});
    setBilled(Object.fromEntries((t.billed??[]).map(r=>[r.key,{poids:value(r.poids),prix:value(r.prix)}])));
    setBilledChanged(false);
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
    const changeName = customMerchant || name !== (selected.mixedMerchants ? "" : selected.merchant ?? "");
    if (changeName && !name) { setError("Choisis un marchand ou laisse le nom actuel."); return; }
    const facture = [];
    if (billedChanged) {
      if (membersChanged) {setError("Enregistre d’abord la composition du lot, puis renseigne le bordereau.");return;}
      for (const [key, r] of Object.entries(billed)) {
        if (!r.poids.trim() && !r.prix.trim()) continue;
        const poids=parseTicketValue(r.poids,"poids");
        const prix=r.prix.trim() ? parseTicketValue(r.prix,"prix") : null;
        if(poids===null || (r.prix.trim() && prix===null)){setError("Vérifie le poids et le prix du bordereau.");return;}
        facture.push({key,poids,prix,raw:r});
      }
      if (!billedRecordFits(facture,editorRows)) {setError("Pour une même pesée, choisis le poids du lot entier ou des poids par sexe, pas les deux.");return;}
    }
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
      if (membersChanged || dateChanged || changeName || billedChanged || changes.poids !== undefined || changes.prix !== undefined) lignes.push(changes);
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
        body: JSON.stringify({ ticket: selected.key, lignes, ...(billedChanged ? {facture:facture.map(r=>({key:r.key,...r.raw}))} : {}), ...(changeName ? { marchand: name } : {}), ...(customMerchant ? { enregistrerMarchand: true } : {}), ...(dateChanged ? { date } : {}), ...(membersChanged ? { retires: removed, ajoutes } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible d’enregistrer le ticket.");
      setSelected(null);
      setNotice(customMerchant ? "Ticket enregistré. Le marchand est disponible dans la liste." : "Ticket enregistré.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d’enregistrer le ticket.");
    } finally { setPending(false); }
  }

  const editorRows = selected ? [...selected.lignes.filter(l => !removed.includes(l.id)),
    ...added.map(a => ({ id:a.id, numero:a.nutrav, sexe:a.sexbov, mode:selected.lignes[0].mode }))].sort(numOrder) : [];
  const draftValues = (lines: typeof editorRows) => lines.map(l => ({
    id: l.id, mode: l.mode,
    poids: parseTicketValue(edited[l.id]?.poids, "poids"), prix: parseTicketValue(edited[l.id]?.prix, "prix"),
  }));

  const billedRows = Object.entries(billed)
    .map(([key, r]) => ({key, poids:parseTicketValue(r.poids,"poids"), prix:parseTicketValue(r.prix,"prix")}))
    .filter((r): r is BilledGroup => r.poids !== null);
  const billedPerAnimal = billedValuesByAnimal(
    billedRows, editorRows,
    (!!selected?.billedStale || added.length > 0 || removed.length > 0) && !billedChanged,
  );

  const totals = ticketTotals(draftValues(editorRows), billedPerAnimal);

  function billedField(key:string,label:string,count:number,whole=false){
    const row=billed[key]??{poids:"",prix:""};
    const poids=parseTicketValue(row.poids,"poids"),prix=parseTicketValue(row.prix,"prix");
    const result=poids===null ? null : billedSummary({key,poids,prix},count);
    const set=(field:"poids"|"prix",v:string)=>{setBilled(prev=>({...prev,[key]:{...row,[field]:v}}));setBilledChanged(true);};
    return <div key={key} className="space-y-1 rounded border p-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-semibold">{label} (kg)<input className={compactField} inputMode="decimal" value={row.poids} onChange={e=>set("poids",e.target.value)}/></label>
        {(row.poids || row.prix) && <label className="text-sm">Prix facturé (€/kg)<input className={compactField} inputMode="decimal" value={row.prix} onChange={e=>set("prix",e.target.value)}/></label>}
      </div>
      {result?.averageKg!=null && (!selected?.billedStale || billedChanged) && <p className="text-sm font-semibold" aria-live="polite">Moyenne {whole ? "du lot" : "du groupe"} : {kg.format(result.averageKg)} kg par animal{result.totalHT!==null && <> · {eur.format(result.totalHT)} HT</>}</p>}
    </div>;
  }

  const visible = tickets.filter(t => t.lignes.some(l => l.numero.includes(query.trim())));
  const pendingTickets = visible.filter(t => { const m = missing(t); return !t.merchant || t.mixedMerchants || t.billedStale || m.poids + m.prix > 0; });
  const completeTickets = visible.filter(t => { const m = missing(t); return !!t.merchant && !t.mixedMerchants && !t.billedStale && m.poids + m.prix === 0; });

  function renderTicket(t: DisplayTicket) {
    const m = missing(t);
    const title = `Vente du ${dateFr(t.date)} · ${t.lignes.length === 1 ? `n° ${t.lignes[0].numero}` : `${t.lignes.length} animaux`}`;
    const groups = sexes.map(sexe => {
      const numeros = t.lignes.filter(l => sexe === "?" ? l.sexe !== "M" && l.sexe !== "F" : l.sexe === sexe).map(l => l.numero);
      const n = numeros.length;
      const label = sexe === "F" ? (n === 1 ? "femelle" : "femelles") : sexe === "M" ? (n === 1 ? "mâle" : "mâles") : "sexe non renseigné";
      return { sexe, numeros, label };
    });
    const detail = [
      !t.merchant || t.mixedMerchants ? "Marchand à vérifier" : "",
      t.billedStale ? "Bordereau à revérifier" : "",
      m.poids ? `${m.poids} poids manquant${m.poids > 1 ? "s" : ""}` : "",
      m.prix ? `${m.prix} prix manquant${m.prix > 1 ? "s" : ""}` : "",
    ].filter(Boolean).join(" · ");
    return <button key={t.key} type="button" onClick={() => open(t)}
      className="flex min-h-14 w-full items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-left">
      <span className="min-w-0">
        {t.merchant && !t.mixedMerchants && <strong className="block text-lg">{t.merchant}</strong>}
        <strong className="block">{title}</strong>
        {groups.filter(g => g.numeros.length > 0).map(g => <span className="block text-sm text-gray-700" key={g.sexe}>{g.numeros.length} {g.label} : {g.numeros.join(", ")}</span>)}
        {detail && <span className="block text-sm text-amber-900">À compléter : {detail}</span>}
      </span>
      <span className="shrink-0 text-sm font-semibold text-green-800">Ouvrir →</span>
    </button>;
  }

  return <section id="tickets-vente" aria-labelledby="titre-tickets" className="scroll-mt-24 space-y-3 rounded-xl bg-white p-3 shadow">
    <h3 id="titre-tickets" className="font-bold text-gray-900">Tickets de vente</h3>
    {!selected && <label className="block text-sm font-semibold">Rechercher un animal dans les tickets<input className={style} type="search" inputMode="numeric" placeholder="Numéro de travail" value={query} onChange={e => setQuery(e.target.value)} /></label>}
    {notice && <p role="status" className="text-sm font-semibold text-green-800">{notice}</p>}
    {selected ? <form onSubmit={save} onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement && !e.nativeEvent.isComposing) e.preventDefault(); }} aria-label="Modifier le ticket" className="space-y-2 rounded-lg border border-green-200 p-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold">{selected.merchant ?? "Marchand non renseigné"} · {dateFr(selected.date)}</h4>
        <button type="button" disabled={pending} className="min-h-11 rounded-lg bg-gray-100 px-4 font-bold text-gray-800" onClick={() => setSelected(null)}>Fermer</button>
      </div>
      <div aria-live="polite" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-950">
        <p><span className="font-semibold">{totals.priced > 0 && totals.priced < editorRows.length ? "Total HT renseigné" : "Total du ticket HT"}</span>{" "}
          <strong className="text-xl tabular-nums">{totals.totalHT === null ? "—" : eur.format(totals.totalHT)}</strong>
        </p>
        <span>{totals.priced < editorRows.length && totals.priced > 0 ? `${totals.priced}/` : ""}{editorRows.length} animaux</span>
        {Array.from(totals.weights, ([mode, poids]) => <span key={mode}>{kg.format(poids)} kg {mode === "VIF" ? "vif" : "carcasse"}</span>)}
      </div>
      <fieldset disabled={pending} className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <label className="block text-sm font-semibold">Date de vente<input className={compactField} type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-40 flex-1 text-sm font-semibold">Marchand du lot
              {customMerchant ? (
                <input autoFocus className={compactField} value={merchant} maxLength={120} placeholder="Saisir le nom"
                  onFocus={e => e.currentTarget.select()} onChange={e => setMerchant(e.target.value)} />
              ) : (
                <select className={compactField} value={merchant} onChange={e => setMerchant(e.target.value)}>
                  <option value="" disabled={!!selected.merchant && !selected.mixedMerchants}>Choisir un marchand</option>
                  {selected.merchant && !selected.mixedMerchants && !marchands.includes(selected.merchant) &&
                    <option value={selected.merchant}>{selected.merchant}</option>}
                  {marchands.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
              )}
            </label>
            <button type="button" className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm font-semibold text-green-900 sm:min-h-9"
              onClick={() => {
                if (customMerchant && !marchands.includes(merchant)) {
                  setMerchant(selected.mixedMerchants ? "" : selected.merchant ?? "");
                }
                setCustomMerchant(!customMerchant);
              }}>
              {customMerchant ? "Liste des marchands" : "Saisir un autre marchand"}
            </button>
          </div>
        </div>
        {customMerchant && <p className="text-sm text-gray-700">Enregistre le ticket pour ajouter ce nom à la liste des marchands.</p>}
        {selected.mixedMerchants && <p className="text-sm text-amber-900">Ce lot contient plusieurs libellés de marchand. Choisis celui à appliquer au lot, ou laisse vide pour ne rien changer.</p>}

        {selected.billedStale && <p className="text-sm text-amber-900">La composition a changé. Vérifie le poids facturé avant de calculer les moyennes.</p>}
        {sexes.map(sex => {
          const group = editorRows.filter(l=>sexOf(l.sexe)===sex);
          if (!group.length) return null;
          return <section key={sex} aria-label={sexLabel[sex]} className="space-y-2 rounded-lg border p-2">
            <h5 className="font-bold">{sexLabel[sex]} · {group.length}</h5>
            {(["VIF","CARCASSE"] as TicketMode[]).map(mode => {
              const rows = group.filter(l=>l.mode===mode);
              if (!rows.length) return null;
              const key = `${sex}-${mode}`;
              const basis = mode === "VIF" ? "vif" : "carcasse";
              return <div key={mode} className="space-y-1">
                <p className="text-xs font-semibold">{mode === "VIF" ? "Poids vif" : "Poids carcasse"}</p><Summary lines={draftValues(rows)} />
                <div className="grid items-start gap-2 md:grid-cols-2">
                  <div className="flex items-end gap-2">
                    <label className="min-w-0 flex-1 text-xs font-semibold">Prix commun · {sexLabel[sex]} (€/kg {basis})
                      <input inputMode="decimal" className={compactField} value={common[key] ?? ""} onChange={e=>setCommon({...common,[key]:e.target.value})} />
                    </label>
                    <button type="button" className={`${primary} sm:min-h-9`} disabled={parseTicketValue(common[key],"prix")===null}
                      onClick={()=>setEdited(prev=>({...prev,...Object.fromEntries(rows.map(l=>[l.id,{...prev[l.id],prix:common[key]}]))}))}>Appliquer à ce groupe</button>
                  </div>
                  {sex !== "?" && billedField(key,"Poids total facturé",rows.length)}
                </div>
                <div className={`${animalColumns} text-xs font-bold text-gray-600`}>
                  <span>Animal</span><span>Poids (kg)</span><span>Prix (€/kg)</span>
                  <span className="hidden sm:block">Montant facturé HT</span>
                </div>
                {rows.map(l => {
                  const billedLine = billedPerAnimal.get(l.id);
                  const billedPrice = billedLine?.price == null ? null : pricePerKg.format(billedLine.price);
                  const billedTotal = billedLine?.totalHT == null ? null : eur.format(billedLine.totalHT);
                  return <div key={l.id} className={`${animalColumns} items-start border-t py-1`}>
                    <span className="min-w-0"><Link href={`/troupeau/${encodeURIComponent(l.numero)}`} target="_blank" rel="noopener noreferrer" className="block pt-2 text-sm font-bold text-green-900 underline" aria-label={`Ouvrir la fiche de l’animal ${l.numero} dans un nouvel onglet`}>{l.numero}</Link></span>
                    <div className="min-w-0">
                      <input aria-label={`Pesée individuelle de l’animal ${l.numero}`} className={compactField} inputMode="decimal"
                        placeholder={billedLine ? kg.format(billedLine.averageKg) : "—"} value={edited[l.id].poids}
                        onChange={e => setEdited({ ...edited, [l.id]: { ...edited[l.id], poids: e.target.value } })} />
                      {billedLine && <p className="mt-1 text-xs text-gray-700">
                        {edited[l.id].poids && <><strong>{kg.format(billedLine.averageKg)} kg</strong> · </>}
                        {edited[l.id].poids ? "moyenne facturée" : "Moyenne facturée"}
                      </p>}
                    </div>
                    <div className="min-w-0">
                      <input aria-label={`Prix de l’animal ${l.numero}`} aria-describedby={billedPrice !== null ? `prix-facture-${l.id}` : undefined}
                        className={billedPrice === null ? compactField : `${compactField} placeholder:text-gray-900 placeholder:opacity-100`}
                        inputMode="decimal" placeholder={billedPrice ?? "—"} value={edited[l.id].prix}
                        onChange={e => setEdited({ ...edited, [l.id]: { ...edited[l.id], prix: e.target.value } })} />
                      {billedPrice !== null && <p id={`prix-facture-${l.id}`} className="mt-1 text-xs text-gray-700">
                        {edited[l.id].prix ? <><strong>{billedPrice} €/kg</strong> · prix du bordereau</> : "Prix du bordereau"}
                      </p>}
                    </div>
                    {billedTotal !== null && <p className="col-start-3 row-start-2 mt-1 min-w-0 text-xs text-gray-700 sm:col-start-4 sm:row-start-1 sm:mt-0 sm:py-2">
                      <span className="block sm:sr-only">Montant facturé</span>
                      <strong className="text-sm text-green-900">{billedTotal} HT</strong>
                    </p>}
                    <button type="button" className="col-start-4 row-start-1 min-h-11 rounded-lg bg-red-50 font-semibold text-red-900 disabled:opacity-40 sm:col-start-5 sm:min-h-9"
                      aria-label={`Retirer le n° ${l.numero}`}
                      disabled={selected.lignes.length - removed.length + added.length === 1}
                      onClick={() => added.some(a=>a.id===l.id) ? setAdded(added.filter(a=>a.id!==l.id)) : setRemoved([...removed,l.id])}>×</button>
                  </div>;
                })}
              </div>;
            })}
          </section>;
        })}
        <div className="space-y-2 rounded-lg bg-gray-50 p-2">
          <p className="text-sm">Si le marchand donne un seul total, renseigne le lot entier ci-dessous <strong>à la place</strong> des totaux par sexe. Les poids individuels restent inchangés.</p>
          {(["VIF","CARCASSE"] as TicketMode[]).map(mode=>{
            const count=editorRows.filter(r=>r.mode===mode).length;
            return count ? billedField(`lot-${mode}`,`Poids facturé du lot entier (${mode==="VIF"?"vif":"carcasse"})`,count,true) : null;
          })}
        </div>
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
      <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-white py-2">
        {billedChanged && <p role="status" className="mr-auto text-sm text-amber-900">Bordereau modifié, à enregistrer.</p>}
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
