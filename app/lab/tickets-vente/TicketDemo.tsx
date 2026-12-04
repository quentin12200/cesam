"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ticketLineAmounts, ticketNumber, ticketProgress, type DemoTicket, type TicketRow } from "@/lib/lab-sale-ticket";

const KEY = "cesam-lab:tickets-vente:v1";
const EXEMPLES: DemoTicket[] = [
  { id: "A", marchand: "Marchand A", date: "2026-12-03", source: "marchand", poidsMarchand: "net", deduction: 0, prixCommun: "", lignes: ["9101","9102","9103"].map(animal => ({ animal, poids: "", prix: "" })) },
  { id: "B", marchand: "Marchand B", date: "2026-12-01", source: "ferme", poidsMarchand: "net", deduction: 3, prixCommun: "5,20", lignes: [{ animal: "9104", poids: "400", prix: "" }, { animal: "9105", poids: "421", prix: "5,40" }] },
];
const DISPONIBLES = ["9106", "9107", "9108", "9109", "9110", "9111"];
const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-950";
const primary = "min-h-11 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-50";
const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const kg = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

function loadTickets(): DemoTicket[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return EXEMPLES;
}

export default function TicketDemo() {
  const [tickets, setTickets] = useState<DemoTicket[]>(EXEMPLES);
  const [draft, setDraft] = useState<DemoTicket | null>(null);
  const [selection, setSelection] = useState(false);
  const [choisis, setChoisis] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // La maquette ne lit que le stockage de cet appareil, et jamais la base du GAEC.
  useEffect(() => { setTickets(loadTickets()); }, []);

  function ouvrir(ticket: DemoTicket) {
    setDraft(ticket);
    setError("");
    setNotice("");
  }

  function modifier<L extends keyof DemoTicket>(key: L, value: DemoTicket[L]) {
    setDraft(current => current ? { ...current, [key]: value } : current);
  }
  function modifierLigne(animal: string, key: "poids" | "prix", value: string) {
    setDraft(current => current ? { ...current, lignes: current.lignes.map(row => row.animal === animal ? { ...row, [key]: value } : row) } : current);
  }

  function sauver(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    const chiffres = [draft.prixCommun, ...draft.lignes.flatMap(row => [row.poids, row.prix])];
    if (chiffres.some(v => v.trim() && ticketNumber(v) === null)) {
      setError("Vérifie les poids et les prix : utilise un nombre positif ou laisse la case vide.");
      return;
    }
    const updated = [draft, ...tickets.filter(t => t.id !== draft.id)];
    try {
      localStorage.setItem(KEY, JSON.stringify(updated));
      setTickets(updated);
      setDraft(null);
      setNotice(ticketProgress(draft).manque ? "Ticket enregistré dans À compléter." : "Ticket enregistré dans Ventes complètes.");
    } catch { setError("L’enregistrement de cette maquette sur cet appareil est indisponible."); }
  }

  const vendus = new Set(tickets.flatMap(t => t.lignes.map(l => l.animal)));
  const disponibles = DISPONIBLES.filter(a => !vendus.has(a));
  const stats = draft ? ticketProgress(draft) : null;

  return <div className="space-y-3">
    {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
    {draft && stats ? (
      <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4" onSubmit={sauver}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Ticket · {draft.lignes.length} veaux</h2>
          <button type="button" className="min-h-11 px-2 text-sm font-semibold text-gray-700" onClick={() => setDraft(null)}>Annuler</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 text-sm font-semibold">Marchand<input className={field} value={draft.marchand} onChange={e => modifier("marchand", e.target.value)} placeholder="Facultatif" /></label>
          <label className="min-w-0 text-sm font-semibold">Date de sortie<input className={field} type="date" required value={draft.date} onChange={e => modifier("date", e.target.value)} /></label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 text-sm font-semibold">Pesée<select className={field} value={draft.source}
            onChange={e => setDraft({ ...draft, source: e.target.value as DemoTicket["source"], deduction: 0, poidsMarchand: "net" })}>
            <option value="ferme">À la ferme</option><option value="marchand">Chez le marchand</option>
          </select></label>
          <label className="min-w-0 text-sm font-semibold">Prix commun (€/kg)<input className={field} inputMode="decimal" value={draft.prixCommun}
            onChange={e => modifier("prixCommun", e.target.value)} placeholder="Facultatif" /></label>
        </div>
        {draft.source === "marchand" && (
          <label className="block text-sm font-semibold">Poids donné par le marchand
            <select className={field} value={draft.poidsMarchand} onChange={e => modifier("poidsMarchand", e.target.value as DemoTicket["poidsMarchand"])}>
              <option value="net">Déjà facturé, sans autre déduction</option><option value="brut">Brut, avant déduction</option>
            </select>
          </label>
        )}
        {(draft.source === "ferme" || draft.poidsMarchand === "brut") && <fieldset className="flex items-center gap-1">
          <legend className="text-sm font-bold">Déduction sur le poids</legend>
          {([0, 2, 3] as const).map(n => <button key={n} type="button" aria-pressed={draft.deduction === n} onClick={() => modifier("deduction", n)}
            className={`min-h-11 flex-1 rounded-lg border px-2 text-sm font-bold ${draft.deduction === n ? "border-green-700 bg-green-100 text-green-950" : "border-slate-300"}`}>{n === 0 ? "0 %" : `−${n} %`}</button>)}
        </fieldset>}
        {draft.source === "marchand" && <p className="text-xs text-gray-600">Bordereau pas encore reçu ? Tu peux laisser les cases vides et revenir sur ce ticket.</p>}
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <div className="grid grid-cols-[3.5rem_1fr_1fr] gap-2 bg-slate-100 px-2 py-2 text-xs font-bold"><span>Veau</span><span>{draft.source === "marchand" && draft.poidsMarchand === "net" ? "Kg facturés" : "Kg pesés"}</span><span>€/kg</span></div>
          {draft.lignes.map((row: TicketRow) => {
            const info = ticketLineAmounts(draft, row);
            return <div key={row.animal} className="grid grid-cols-[3.5rem_1fr_1fr] items-center gap-x-2 gap-y-1 border-t px-2 py-1.5">
              <strong>{row.animal}</strong>
              <input className={field} aria-label={`Poids du veau ${row.animal}`} inputMode="decimal" value={row.poids} placeholder="—" onChange={e => modifierLigne(row.animal, "poids", e.target.value)} />
              <input className={field} aria-label={`Prix du veau ${row.animal}`} inputMode="decimal" value={row.prix} placeholder={draft.prixCommun || "—"} onChange={e => modifierLigne(row.animal, "prix", e.target.value)} />
              {info.poidsFacture !== null && info.poidsFacture !== ticketNumber(row.poids) && <span className="col-start-2 text-xs text-gray-600">{kg.format(info.poidsFacture)} kg facturés</span>}
            </div>;
          })}
        </div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t bg-white py-2">
          <p aria-live="polite" className="text-sm"><strong>{stats.manque ? (stats.cents ? `Sous-total : ${euro.format(stats.cents / 100)}` : "À compléter") : `Total : ${euro.format(stats.cents / 100)}`}</strong>{stats.manque > 0 && <span className="ml-1 text-xs text-gray-600">· {stats.manque} ligne(s) à compléter</span>}</p>
          <button className={primary} type="submit">Enregistrer le ticket</button>
        </div>
      </form>
    ) : (
      <>
        <button type="button" className={primary} disabled={!disponibles.length} onClick={() => { setSelection(!selection); setChoisis([]); setNotice(""); }}>{selection ? "Annuler la sélection" : "+ Nouvelle vente"}</button>
        {selection && <div className="space-y-2 rounded-xl border bg-white p-3">
          <h2 className="font-bold">Sélectionne les veaux fictifs</h2>
          <div className="grid grid-cols-3 gap-1">{disponibles.map(animal => <label key={animal} className="flex min-h-11 items-center gap-2 rounded border px-2 text-sm"><input type="checkbox" checked={choisis.includes(animal)} onChange={e => setChoisis(e.target.checked ? [...choisis, animal] : choisis.filter(a => a !== animal))} />{animal}</label>)}</div>
          <button type="button" className={primary} disabled={!choisis.length} onClick={() => {
            ouvrir({ id: crypto.randomUUID(), marchand: "", date: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date()), source: "marchand", poidsMarchand: "net", deduction: 0, prixCommun: "", lignes: choisis.map(animal => ({ animal, poids: "", prix: "" })) });
            setSelection(false);
          }}>Ouvrir le ticket ({choisis.length})</button>
        </div>}
        {([true, false] as const).map(pending => {
          const group = tickets.filter(t => (ticketProgress(t).manque > 0) === pending);
          return <section key={String(pending)} className="space-y-2">
            <h2 className="font-bold">{pending ? "À compléter" : "Ventes complètes"}</h2>
            {group.length === 0 && <p className="text-sm text-gray-600">Aucun ticket.</p>}
            {group.map(t => <button key={t.id} type="button" onClick={() => ouvrir(t)} className="flex min-h-14 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left">
              <span><strong className="block">{t.marchand || "Marchand non renseigné"} · {t.lignes.length} veaux</strong><span className="text-sm text-gray-600">{new Date(t.date + "T12:00Z").toLocaleDateString("fr-FR")}</span></span>
              <span className="text-sm font-semibold text-green-800">Ouvrir →</span>
            </button>)}
          </section>;
        })}
      </>
    )}
  </div>;
}
