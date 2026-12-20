"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { pictos } from "./AnimalPictos";
import { ChevronLeft, Droplet, Activity, Baby, ChevronDown, HeartPulse, Scale, ChevronRight, Dna, Syringe, CalendarDays, Leaf } from "lucide-react";
import BreedingDateEditor from "@/components/BreedingDateEditor";

const categories = {
  repro: { label: "Repro", icon: Baby, color: "bg-purple-100 text-purple-800" },
  sante: { label: "Santé", icon: HeartPulse, color: "bg-rose-100 text-rose-800" },
  pesees: { label: "Pesées", icon: Scale, color: "bg-sky-100 text-sky-800" },
};

export type JournalEntry = {
  id: string;
  date: string;
  category: keyof typeof categories;
  title: string;
  detail?: string;
  link?: { href: string; label: string };
  calves?: { href: string; label: string }[];
  breedingId?: string;
  naissance?: boolean;
  ivv?: number;
  conduite?: boolean;
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
const filters = ["all", "repro", "sante", "pesees"] as const;
const pageSize = 8;

export default function AnimalJournal({ entries, alerts, registryHref, frise, initialLimit = pageSize }: {
  entries: JournalEntry[];
  alerts: { key: string; label: string; date: string; late: boolean; href: string }[];
  registryHref?: string;
  initialLimit?: number;
  frise?: boolean;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [limit, setLimit] = useState(initialLimit);
  const visible = filter === "all" ? entries : entries.filter((entry) => !entry.naissance && !entry.conduite && entry.category === filter);
  const piste = useRef<HTMLOListElement>(null);
  const [special, setSpecial] = useState("");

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
    const choix: [string,string][] = filters.map(key=>[key,key==="all" ? "Tout" : key==="repro" ? "Reproduction" : categories[key].label]);
    if (entries.some(e=>e.id.startsWith("velage-"))) choix.push(["velages","Vêlages"]);
    if (entries.some(e=>e.conduite || e.id.startsWith("tarissement"))) choix.push(["conduite","Conduite"]);
    function choisir(key: string) {
      const standard = filters.find(f=>f===key);
      setSpecial(standard ? "" : key);
      setFilter(standard ?? "all");
      setLimit(initialLimit);
      piste.current?.scrollTo({left:0});
    }
    function defiler(sens: number) {
      const el = piste.current;
      if (el) el.scrollBy({left:sens*el.clientWidth/3,behavior:"smooth"});
    }
    return <section aria-labelledby="titre-frise" className="rounded-2xl bg-white px-3 py-3 text-emerald-950 shadow-sm sm:px-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 id="titre-frise" className="text-xl font-bold tracking-tight">Frise de vie</h3>
        <select aria-label="Filtrer la frise" value={special || filter} onChange={e=>choisir(e.target.value)}
          className="min-h-10 max-w-[57%] rounded-xl bg-[#edf4ee] px-2 text-sm font-semibold md:hidden">
          {choix.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
        <div className="hidden flex-wrap gap-3 md:flex">
          {choix.map(([key,label])=><button type="button" key={key} aria-pressed={(special||filter)===key} onClick={()=>choisir(key)}
            className="min-h-10 border-b-2 border-transparent text-sm text-slate-600 aria-pressed:border-emerald-800 aria-pressed:font-bold aria-pressed:text-emerald-950">{label}</button>)}
        </div>
        {Math.min(limit,jours.size)>3 && <div className="hidden md:flex">
          <button type="button" aria-label="Plus récent" onClick={()=>defiler(-1)} className="rounded-full p-2 hover:bg-emerald-50"><ChevronLeft size={20}/></button>
          <button type="button" aria-label="Plus ancien" onClick={()=>defiler(1)} className="rounded-full p-2 hover:bg-emerald-50"><ChevronRight size={20}/></button>
        </div>}
      </div>
      {!jours.size && <p className="pb-2 text-sm text-slate-600">Aucun événement pour ce filtre.</p>}
      <ol ref={piste} className="md:flex md:overflow-x-auto md:snap-x md:pb-2" aria-label="Événements par date">
        {Array.from(jours).slice(0,limit).map(([jour,actes])=>(
          <li key={jour} className="relative grid grid-cols-[4.3rem_1fr] gap-x-3 sm:grid-cols-[7rem_1fr] sm:gap-x-5 md:flex md:flex-col md:min-w-0 md:grow md:basis-1/3 md:shrink-0 md:snap-start md:text-center">
            <time dateTime={actes[0].date} className="pt-3 text-right text-xs font-semibold tabular-nums text-slate-600 sm:text-sm md:text-center md:pb-3">{jour}</time>
            <div className="relative min-w-0 border-l-2 border-emerald-100 pb-2 pl-3 sm:pl-5 md:border-l-0 md:border-t-2 md:border-emerald-500 md:pl-0 md:pt-3">
              <span aria-hidden="true" className="absolute -left-[6px] top-[17px] size-2.5 rounded-full bg-emerald-700 ring-4 ring-white md:left-1/2 md:-translate-x-1/2 md:-top-1.5"/>
              {actes.map(acte=>{
                const icon = acte.id.startsWith("tarissement") ? <Droplet/> :
                  acte.id.startsWith("echo-") ? pictos.echo :
                  acte.id.startsWith("saillie-") ? pictos.saillie :
                  acte.id.startsWith("velage-") ? pictos.velage :
                  acte.category==="pesees" ? pictos.pesee :
                  acte.id.startsWith("vaccin-") ? <Syringe/> :
                  acte.naissance || acte.conduite ? <Leaf/> :
                  acte.category==="sante" ? <HeartPulse/> : <Dna/>;
                const couleur = acte.category==="sante" || acte.id.startsWith("echo-") ? "bg-emerald-100" : acte.category==="pesees" ? "bg-sky-100" : acte.id.startsWith("tarissement") || acte.id.startsWith("velage-") ? "bg-indigo-100" : "bg-amber-100";
                const contenu = <>
                  <span aria-hidden="true" className={"shrink-0 rounded-full p-2 text-emerald-950 [&>svg]:size-5 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:stroke-2 [&>svg]:[stroke-linecap:round] [&>svg]:[stroke-linejoin:round] "+couleur}>{icon}</span>
                  <span className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-900">
                    {acte.title}{" "}
                    {acte.ivv != null && acte.ivv > 0 && <span title="Intervalle depuis le vêlage précédent" className="ml-1 inline-block whitespace-nowrap rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-900">IVV {acte.ivv} j</span>}
                    {acte.nombre > 1 && <span className="text-xs font-medium text-slate-600">· {acte.nombre} saisies</span>}
                    {acte.detail && <span className="block text-xs font-normal text-slate-600 sm:ml-2 sm:inline">{acte.detail}</span>}
                  </span>
                  {acte.link && <ChevronRight size={15} className="shrink-0 text-emerald-700" aria-hidden="true"/>}
                </>;
                const style = "flex min-h-11 items-center gap-2 rounded-lg py-1.5 sm:px-2 md:flex-col md:relative md:px-5 md:[&>svg:last-child]:absolute md:[&>svg:last-child]:right-1";
                return <div key={acte.id} className="border-b border-slate-100 last:border-0">
                  {acte.link ? <a href={acte.link.href} title={acte.link.label} className={style+" hover:bg-emerald-50"}>{contenu}</a> : <div className={style}>{contenu}</div>}
                  {acte.calves?.map(veau=><Link className="ml-6 md:ml-0 inline-flex min-h-10 items-center text-xs font-semibold text-emerald-800 underline" key={veau.href} href={veau.href}>{veau.label}</Link>)}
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
          {filters.map((key) => (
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
                    {entry.breedingId && <BreedingDateEditor id={entry.breedingId} date={entry.date} />}
                    {entry.calves?.map((calf) => <Link key={calf.href} href={calf.href} className="flex min-h-11 items-center font-semibold text-green-800 underline">{calf.label}</Link>)}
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