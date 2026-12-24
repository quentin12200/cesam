"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ChaleursHistory from "./ChaleursHistory";
import { tempsEcouleFrise } from "@/lib/animal-frise-age";
import Link from "next/link";
import { Activity, Baby, ChevronDown, HeartPulse, Scale, ChevronRight, Syringe, CalendarDays, Leaf, Pencil, RotateCcw, LogOut } from "lucide-react";
import CalvingIcon from "@/components/CalvingIcon";
import { BreedingIcon, WeighingIcon, UltrasoundIcon } from "@/components/CesamActionIcons";

const categories = {
  repro: { label: "Repro", icon: Baby, color: "bg-purple-100 text-purple-800" },
  sante: { label: "Santé", icon: HeartPulse, color: "bg-rose-100 text-rose-800" },
  pesees: { label: "Pesées", icon: Scale, color: "bg-sky-100 text-sky-800" },
  sorties: { label: "Sorties", icon: LogOut, color: "bg-amber-100 text-amber-900" },
};

export type JournalEntry = {
  id: string;
  date: string;
  category: keyof typeof categories;
  title: string;
  detail?: string;
  link?: { href: string; label: string };
  calves?: { key: string; href?: string; label: string; details: string; deathStatus?: string }[];
  breedingId?: string;
  naissance?: boolean;
  ivv?: number;
  conduite?: boolean;
  heat?: {id:string;date:string;notes:string|null};
};

type CancelledHeat = { actionId:string; date:string; notes:string|null };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
const filters = ["all", "repro", "sante", "pesees", "sorties"] as const;
const pageSize = 8;

function VeauxFrise({ calves }: { calves?: JournalEntry["calves"] }) {
  if (!calves?.length) return null;
  return <ul className="mb-1 ml-7 space-y-0.5 sm:ml-9">
    {calves.map(veau => <li key={veau.key} className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-slate-600">
      {veau.href
        ? <Link className="inline-flex min-h-9 items-center break-words font-semibold text-emerald-800 underline" href={veau.href}>{veau.label}</Link>
        : <span className="py-2 font-semibold">{veau.label}</span>}
      {veau.deathStatus && <span className="rounded-md bg-rose-100 px-2 py-0.5 font-semibold text-rose-950">{veau.deathStatus}</span>}
      {veau.details && <span className="min-w-0 break-words">{veau.details}</span>}
    </li>)}
  </ul>;
}

export default function AnimalJournal({ entries, alerts, registryHref, frise, dateReference, initialLimit = pageSize, cancelledHeats = [], testReproEnabled = false }: {
  entries: JournalEntry[];
  dateReference: string;
  alerts: { key: string; label: string; date: string; late: boolean; href: string }[];
  registryHref?: string;
  initialLimit?: number;
  frise?: boolean;
  cancelledHeats?: CancelledHeat[];
  testReproEnabled?: boolean;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [limit, setLimit] = useState(initialLimit);
  const visible = filter === "all" ? entries : entries.filter((entry) => !entry.naissance && !entry.conduite && entry.category === filter);
  const [special, setSpecial] = useState("");
  const router = useRouter();
  const [restoring, setRestoring] = useState<string|null>(null);
  const [restored, setRestored] = useState<string[]>([]);
  const [restoreError, setRestoreError] = useState("");
  const archives = cancelledHeats.filter(heat => !restored.includes(heat.actionId));

  async function restoreHeat(heat: CancelledHeat) {
    if (restoring || testReproEnabled) return;
    if (!window.confirm(`Restaurer la chaleur du ${dateFormat.format(new Date(heat.date))} ? Elle comptera de nouveau dans le suivi.`)) return;
    setRestoring(heat.actionId);
    setRestoreError("");
    try {
      const response = await fetch(`/api/undo/${encodeURIComponent(heat.actionId)}`, { method: "POST" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Restauration impossible");
      setRestored(items=>[...items, heat.actionId]);
      router.refresh();
    } catch (error) {
      setRestoreError(error instanceof Error ? error.message : "Restauration impossible");
    } finally {
      setRestoring(null);
    }
  }

  if (frise) {
    const jours = new Map<string, (JournalEntry & {nombre: number})[]>();
    const selection = special === "velages" ? entries.filter(e=>e.id.startsWith("velage-"))
      : special === "conduite" ? entries.filter(e=>e.conduite || e.id.startsWith("tarissement")) : visible;
    for (const acte of selection) {
      const jour = dateFormat.format(new Date(acte.date));
      const groupe = jours.get(jour);
      const identique = acte.id.startsWith("echo-") && groupe?.find(a =>
        a.id.startsWith("echo-") && a.title === acte.title && a.detail === acte.detail && a.link?.href === acte.link?.href
      );
      if (identique) identique.nombre++;
      else if (groupe) groupe.push({...acte, nombre:1});
      else jours.set(jour, [{...acte, nombre:1}]);
    }
    return <section aria-labelledby="titre-frise" className="rounded-2xl bg-white px-3 py-3 text-emerald-950 shadow-sm sm:px-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id="titre-frise" className="text-base font-bold tracking-tight">Frise de vie</h3>
        <select aria-label="Filtrer la frise" value={special || filter}
          onChange={e=>{
            const key = e.target.value;
            const standard = filters.find(f=>f===key);
            setSpecial(standard ? "" : key);
            setFilter(standard ?? "all");
            setLimit(initialLimit);
          }}
          className="min-h-10 max-w-[57%] rounded-xl bg-[#edf4ee] px-2 text-sm font-semibold">
          {filters.filter(key => key !== "sorties" || entries.some(e => e.category === "sorties")).map(key=><option key={key} value={key}>{key==="all" ? "Tout" : key==="repro" ? "Reproduction" : categories[key].label}</option>)}
          {entries.some(e=>e.id.startsWith("velage-")) && <option value="velages">Vêlages</option>}
          {entries.some(e=>e.conduite || e.id.startsWith("tarissement")) && <option value="conduite">Conduite</option>}
        </select>
      </div>
      {!jours.size && <p className="pb-2 text-sm text-slate-600">Aucun événement pour ce filtre.</p>}
      <ol>
        {Array.from(jours).slice(0,limit).map(([jour,actes])=>(
          <li key={jour} className="relative grid grid-cols-[4.3rem_1fr] gap-x-3 sm:grid-cols-[7rem_1fr] sm:gap-x-5">
            <div className="pt-3 text-right tabular-nums">
              <time dateTime={actes[0].date} className="block text-xs font-semibold text-slate-600 sm:text-sm">{jour}</time>
              <span className="block text-[11px] leading-tight text-slate-500">{tempsEcouleFrise(actes[0].date, dateReference)}</span>
            </div>
            <div className="relative min-w-0 border-l-2 border-emerald-100 pb-2 pl-3 sm:pl-5">
              <span aria-hidden="true" className="absolute -left-[6px] top-[17px] size-2.5 rounded-full bg-emerald-700 ring-4 ring-white"/>
              {actes.map(acte=>{
                const Icon = acte.category === "sorties" ? LogOut : acte.naissance || acte.conduite || acte.id.startsWith("tarissement") ? Leaf : acte.category==="pesees" ? WeighingIcon : acte.id.startsWith("vaccin-") ? Syringe : acte.category==="sante" ? HeartPulse : acte.id.startsWith("velage-") ? CalvingIcon : acte.id.startsWith("echo-") ? UltrasoundIcon : BreedingIcon;
                const couleur = acte.category === "sorties" ? "text-amber-900" : acte.naissance || acte.conduite || acte.id.startsWith("tarissement") ? "text-emerald-700" : acte.category==="pesees" ? "text-sky-700" : acte.category==="sante" ? "text-emerald-700" : "text-violet-700";
                const contenu = <>
                  <Icon aria-hidden="true" size={17} className={"shrink-0 "+couleur}/>
                  <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">
                    {acte.title}{" "}
                    {acte.ivv != null && acte.ivv > 0 && <span title="Intervalle depuis le vêlage précédent" className="ml-1 inline-block whitespace-nowrap rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-900">IVV {acte.ivv} j</span>}
                    {acte.nombre > 1 && <span className="text-xs font-medium text-slate-600">· {acte.nombre} saisies</span>}
                    {acte.detail && <span className="block text-xs font-normal text-slate-600 sm:ml-2 sm:inline">{acte.detail}</span>}
                  </span>
                  {acte.heat ? <Pencil size={14} className="shrink-0 text-emerald-700" aria-hidden="true"/> : acte.link && <ChevronRight size={15} className="shrink-0 text-emerald-700" aria-hidden="true"/>}
                </>;
                const style = "flex min-h-11 items-center gap-2 rounded-lg py-1.5 sm:px-2";
                return <div key={acte.id} className="border-b border-slate-100 last:border-0">
                  {acte.heat ? <ChaleursHistory initialChaleurs={[acte.heat]} testReproEnabled={testReproEnabled} inlineTrigger={contenu} inlineClassName={style+" w-full text-left hover:bg-emerald-50"}/> : acte.link ? <a href={acte.link.href} title={acte.link.label} className={style+" hover:bg-emerald-50"}>{contenu}</a> : <div className={style}>{contenu}</div>}
                  <VeauxFrise calves={acte.calves} />
                </div>;
              })}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {jours.size>limit && <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold" onClick={()=>setLimit(n=>n+pageSize)}>Remonter dans le temps <ChevronDown size={16}/></button>}
        {registryHref && <Link href={registryHref} className="ml-auto inline-flex min-h-10 items-center gap-1 text-xs text-emerald-800"><CalendarDays size={14}/>Registre saillies et IA</Link>}
      </div>
      {archives.length > 0 && <details className="mt-2 border-t border-slate-100 pt-2">
        <summary className="cursor-pointer rounded-lg py-2 text-xs font-semibold text-slate-600">Chaleurs annulées ({archives.length})</summary>
        <p className="mb-1 text-xs text-slate-500">Ces saisies ne comptent plus dans le suivi. Elles restent restaurables.</p>
        <ul className="divide-y divide-slate-100">{archives.map(heat=><li key={heat.actionId} className="flex items-center justify-between gap-2 py-1 text-xs">
          <span><time dateTime={heat.date} className="font-semibold">{dateFormat.format(new Date(heat.date))}</time>{heat.notes && <span className="block text-slate-500">{heat.notes}</span>}</span>
          <button type="button" disabled={Boolean(restoring) || testReproEnabled} onClick={()=>void restoreHeat(heat)} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-40"><RotateCcw size={14}/>{restoring===heat.actionId?"Restauration…":"Restaurer"}</button>
        </li>)}</ul>
        {restoreError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{restoreError}</p>}
      </details>}
    </section>;
  }

  return (
    <section aria-labelledby="journal-title" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-emerald-50 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h3 id="journal-title" className="flex items-center gap-2 text-lg font-bold text-emerald-950">
            <Activity size={20} aria-hidden="true" /> Journal de vie
          </h3>
          {registryHref && <Link href={registryHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-900 underline underline-offset-2">
            Registre saillies et IA
          </Link>}
        </div>
        {alerts.length > 0 && (
          <ul aria-label="À faire" className="mt-1 grid gap-2 sm:grid-cols-2">
            {alerts.map((alert) => (
              <li key={alert.key}>
                <Link href={alert.href} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 hover:bg-amber-100">
                  <strong>{alert.label}</strong>
                  <span>{alert.late ? "En retard · échéance du" : "À faire jusqu’au"} {dateFormat.format(new Date(alert.date))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="p-3 sm:px-5">
        <div role="group" aria-label="Filtrer le journal" className="flex flex-wrap gap-1">
          {filters.filter(key => key !== "sorties" || entries.some(e => e.category === "sorties")).map((key) => (
            <button key={key} type="button" aria-pressed={key === filter}
              onClick={() => { setFilter(key); setLimit(initialLimit); }}
              className={`min-h-11 rounded-xl px-2.5 text-sm font-semibold sm:px-4 ${key === filter ? "bg-green-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
              {key === "all" ? "Tout" : categories[key].label}
            </button>
          ))}
        </div>
        {visible.length === 0 && <p className="py-4 text-sm text-slate-600">Aucun événement enregistré dans cette vue.</p>}
        <ol className="mt-2 divide-y divide-slate-100">
          {visible.slice(0, limit).map((entry) => {
            const { icon: Icon, color } = categories[entry.category];
            return (
              <li key={entry.id}>
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg px-1 py-2 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                    <span className={`rounded-lg p-2 ${color}`}><Icon size={16} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">{entry.title}</span>
                    <time className="shrink-0 text-right text-xs text-slate-600 sm:text-sm" dateTime={entry.date}>
                      {dateFormat.format(new Date(entry.date))}
                    </time>
                    <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-slate-500 group-open:rotate-180" />
                  </summary>
                  <div className="ml-10 rounded-lg bg-slate-50 px-3 py-1 text-sm text-slate-700">
                    {entry.detail && <p className="pt-2">{entry.detail}</p>}
                    <VeauxFrise calves={entry.calves} />
                    {entry.link && <Link href={entry.link.href} className="flex min-h-11 items-center font-semibold text-green-800 underline">{entry.link.label}</Link>}
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
        {visible.length > limit && (
          <button type="button" onClick={() => setLimit(limit + pageSize)}
            className="mt-2 min-h-11 text-sm font-semibold text-green-800 underline underline-offset-2">{initialLimit === 3 && limit === 3 ? "Voir la suite du journal" : "Voir les événements plus anciens"}</button>
        )}
      </div>
    </section>
  );
}
