"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  MilkOff,
  RotateCcw,
  Scissors,
  X,
} from "lucide-react";
import {
  formatAge,
  getEtatLabel,
  type EtatGestation,
} from "@/lib/utils";
import { weaningPageLists, type WeaningHistoryRow, type DryOffHistoryRow } from "@/lib/weaning-page-lists";
import { formatWeaningAgeDays } from "@/lib/weaning-age-display";
import ReproductionListBadge from "@/app/components/ReproductionListBadge";
import type {
  WeaningDryOffAction,
  WeaningDryOffCandidate,
} from "@/lib/weaning-dry-off";

const SWIPE_THRESHOLD = 72;
const MAX_SWIPE = 112;
const REVERSIBLE_DURATION_MS = 12 * 60 * 60 * 1000;
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", {timeZone:"Europe/Paris"});
const emptyHistory: WeaningHistoryRow[] = [];
const emptyDryOff: DryOffHistoryRow[] = [];
type PageView = "now" | "soon" | "done" | "dryOff";
type CorrectionPreview={revision:string;nutrav:string;name:string|null;date:string;active:boolean;restoreMother:boolean;motherCurrentlyTarie:boolean;mother:{nutrav:string;name:string|null}|null};
type CorrectionSelection={id:string;date:string;label:string;plan:CorrectionPreview|null;error:string;loading:boolean};

function localDateValue() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function animalLabel(animal: { nutrav: string; nobovi: string | null }) {
  return `${animal.nutrav}${animal.nobovi ? ` — ${animal.nobovi}` : ""}`;
}

function WeaningIdentity({
  calf, mother, birthDate, weaningDate
}: {
  calf: {nutrav:string; nobovi:string|null};
  mother: {nutrav:string; nobovi:string|null}|null;
  birthDate: string;
  weaningDate?: string;
}) {
  const age = formatAge(new Date(birthDate),weaningDate?new Date(weaningDate):undefined).replace(/(\d+) m\b/g,"$1 mois");
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,.95fr)] items-stretch gap-1.5 sm:gap-3" data-weaning-identities>
      <Link href={`/troupeau/${calf.nutrav}`} className="min-w-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 hover:border-emerald-400">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-emerald-800">Veau</span>
        <span className="block font-mono text-lg font-black leading-snug text-emerald-950 sm:text-xl">{calf.nutrav}</span>
        {calf.nobovi&&<span className="block break-words text-xs font-semibold leading-tight text-emerald-950">{calf.nobovi}</span>}
      </Link>
      {mother?<Link href={`/troupeau/${mother.nutrav}`} className="min-w-0 rounded-lg border border-amber-200 bg-amber-50 px-2 py-2 hover:border-amber-400">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-amber-900">Mère</span>
        <span className="block font-mono text-lg font-black leading-snug text-amber-950 sm:text-xl">{mother.nutrav}</span>
        {mother.nobovi&&<span className="block break-words text-xs font-semibold leading-tight text-amber-950">{mother.nobovi}</span>}
      </Link>:<div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-2"><span className="block text-[11px] font-bold uppercase tracking-wide text-slate-700">Mère</span><span className="text-sm font-bold text-slate-700">Inconnue</span></div>}
      <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-2">
        <span className="block text-[11px] font-bold uppercase leading-tight tracking-wide text-slate-700">{weaningDate?"Âge au sevrage":"Âge du veau"}</span>
        <strong className="mt-1 block break-words text-base font-black leading-tight text-slate-900 sm:text-lg">{age}</strong>
      </div>
    </div>
  );
}

function CandidateLine({
  candidate,
  thresholdMonths,
  soon,
  busy,
  error,
  compact,
  dedicated = false,
  recordedWeaningDate,
  motherReproductionStatus,
  onQuickAction,
  onManualDryOff,
}: {
  candidate: WeaningDryOffCandidate;
  thresholdMonths: number;
  soon: boolean;
  busy: boolean;
  error: string;
  compact: boolean;
  dedicated?: boolean;
  recordedWeaningDate?: string;
  motherReproductionStatus?: EtatGestation;
  onQuickAction: (
    candidate: WeaningDryOffCandidate,
    action: WeaningDryOffAction
  ) => void;
  onManualDryOff: (candidate: WeaningDryOffCandidate) => void;
}) {
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const currentOffset = useRef(0);
  const horizontalSwipe = useRef(false);
  const quickAction: WeaningDryOffAction = candidate.recentlyWeaned
    ? "UNDO_WEANING"
    : candidate.willAutoDryOff
      ? "COMBINED"
      : "WEAN_ONLY";
  const showLastCalfMessage =
    candidate.willAutoDryOff &&
    candidate.cycleCalfCount > 1 &&
    candidate.cycleWeanedCount > 0 &&
    candidate.cyclePendingCount === 1;

  function updateOffset(value: number) {
    currentOffset.current = value;
    setSwipeOffset(value);
  }

  function onTouchStart(event: React.TouchEvent) {
    if (busy) return;
    touchStartX.current = event.touches[0].clientX;
    touchStartY.current = event.touches[0].clientY;
    horizontalSwipe.current = false;
    setSwiping(true);
  }

  function onTouchMove(event: React.TouchEvent) {
    if (busy) return;
    const dx = event.touches[0].clientX - touchStartX.current;
    const dy = event.touches[0].clientY - touchStartY.current;
    if (!horizontalSwipe.current && Math.abs(dx) > Math.abs(dy) + 6) {
      horizontalSwipe.current = true;
    }
    if (!horizontalSwipe.current) return;

    const directionalOffset = candidate.recentlyWeaned
      ? Math.max(0, Math.min(MAX_SWIPE, dx))
      : Math.min(0, Math.max(-MAX_SWIPE, dx));
    updateOffset(directionalOffset);
  }

  function onTouchEnd() {
    setSwiping(false);
    if (!horizontalSwipe.current || busy) {
      updateOffset(0);
      return;
    }
    const completed = candidate.recentlyWeaned
      ? currentOffset.current >= SWIPE_THRESHOLD
      : currentOffset.current <= -SWIPE_THRESHOLD;
    updateOffset(0);
    if (completed) onQuickAction(candidate, quickAction);
  }

  const statusText = candidate.recentlyWeaned
    ? candidate.automaticDryOffAtWeaning
      ? "Sevré — mère également tarie"
      : dedicated ? "Sevré" : "Sevré aujourd’hui"
    : showLastCalfMessage
      ? "Dernier veau à sevrer : la mère sera automatiquement tarie."
      : soon
        ? "Sevrage anticipé possible"
        : `Seuil de ${thresholdMonths} mois atteint`;

  return (
    <article
      className={`relative overflow-hidden rounded-lg border ${
        candidate.recentlyWeaned
          ? "border-slate-200 bg-slate-100"
          : "border-slate-200 bg-white"
      }`}
      data-swipe-direction={candidate.recentlyWeaned ? "right" : "left"}
    >
      <div
        className={`absolute inset-0 flex items-center px-4 text-xs font-bold text-white md:hidden ${
          candidate.recentlyWeaned
            ? "justify-start bg-amber-600"
            : "justify-end bg-green-700"
        }`}
      >
        {candidate.recentlyWeaned ? (
          <span className="flex items-center gap-1.5">
            <RotateCcw size={16} /> Annuler
          </span>
        ) : (
          <span className="flex items-center gap-1.5">
            <Scissors size={16} /> Sevrer
          </span>
        )}
      </div>

      <div
        className={`relative flex touch-pan-y select-none flex-col gap-2 p-3 sm:flex-row sm:items-start ${
          candidate.recentlyWeaned ? "bg-slate-100" : "bg-white"
        }`}
        style={{
          transform: `translateX(${swipeOffset}px)`,
          transition: swiping ? "none" : "transform 0.2s ease",
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          setSwiping(false);
          updateOffset(0);
        }}
      >
        <div className="min-w-0 flex-1">
          {dedicated ? (
            <>
              <WeaningIdentity calf={candidate.calf} mother={candidate.mother} birthDate={candidate.calf.birthDate} weaningDate={recordedWeaningDate}/>
              {recordedWeaningDate&&<p className="mt-1 text-xs font-semibold text-slate-600">Sevré le {dateLabel(recordedWeaningDate)}</p>}
              {motherReproductionStatus&&<ReproductionListBadge etat={motherReproductionStatus} fallbackLabel={getEtatLabel(motherReproductionStatus)} gestationDays={null} prefix="Mère · " className="mt-1 py-1 text-[11px]"/>}
            </>
          ) : compact ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/troupeau/${candidate.calf.nutrav}`}
                  className="min-w-0 rounded-lg border border-green-200 bg-green-50 px-2.5 py-2 hover:border-green-300"
                >
                  <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-green-700">
                    Veau
                  </span>
                  <span
                    className={`block truncate font-mono text-base font-black leading-tight ${
                      candidate.recentlyWeaned
                        ? "text-slate-700"
                        : "text-green-950"
                    }`}
                  >
                    {candidate.calf.nutrav}
                  </span>
                  {candidate.calf.nobovi && (
                    <span className="block truncate text-[11px] font-semibold text-slate-600">
                      {candidate.calf.nobovi}
                    </span>
                  )}
                </Link>
                <Link
                  href={`/troupeau/${candidate.mother.nutrav}`}
                  className="min-w-0 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 hover:border-amber-300"
                >
                  <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-amber-700">
                    Mère
                  </span>
                  <span className="block truncate font-mono text-base font-black leading-tight text-amber-950">
                    {candidate.mother.nutrav}
                  </span>
                  {candidate.mother.nobovi && (
                    <span className="block truncate text-[11px] font-semibold text-slate-600">
                      {candidate.mother.nobovi}
                    </span>
                  )}
                </Link>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700">
                  Âge du veau · {formatAge(new Date(candidate.calf.birthDate))}
                </span>
                {motherReproductionStatus && (
                  <ReproductionListBadge
                    etat={motherReproductionStatus}
                    fallbackLabel={getEtatLabel(motherReproductionStatus)}
                    gestationDays={null}
                    prefix="Mère · "
                    className="py-1 text-[11px]"
                  />
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                href={`/troupeau/${candidate.calf.nutrav}`}
                className={`text-sm font-extrabold hover:underline ${
                  candidate.recentlyWeaned ? "text-slate-700" : "text-green-800"
                }`}
              >
                {animalLabel(candidate.calf)}
              </Link>
              <p className="text-xs text-slate-600">
                {recordedWeaningDate ? `Sevré le ${dateLabel(recordedWeaningDate)} · à ${formatAge(new Date(candidate.calf.birthDate), new Date(recordedWeaningDate))}` : formatAge(new Date(candidate.calf.birthDate))}
                <span className="mx-1 text-slate-300">·</span>
                Mère :{" "}
                <Link
                  href={`/troupeau/${candidate.mother.nutrav}`}
                  className="font-semibold text-amber-800 hover:underline"
                >
                  {animalLabel(candidate.mother)}
                </Link>
              </p>
            </>
          )}
          {candidate.cycleCalfCount > 1 && (
            <p className="mt-1 text-[11px] font-semibold text-slate-600">
              {candidate.cycleWeanedCount} veau
              {candidate.cycleWeanedCount > 1 ? "x" : ""} sur{" "}
              {candidate.cycleCalfCount} sevré
              {candidate.cycleWeanedCount > 1 ? "s" : ""}
            </p>
          )}
          <p
            className={`mt-1 text-[11px] font-semibold ${
              candidate.recentlyWeaned
                ? "text-slate-700"
                : showLastCalfMessage
                  ? "text-blue-700"
                  : soon
                    ? "text-slate-500"
                    : "text-orange-700"
            }`}
          >
            {statusText}
          </p>
          <p className="mt-1 text-[10px] font-medium text-slate-400 md:hidden">
            {candidate.recentlyWeaned
              ? "Glisser à droite pour annuler"
              : "Glisser à gauche pour sevrer"}
          </p>
          {dedicated&&candidate.recentlyWeaned&&<button type="button" onClick={()=>onQuickAction(candidate,"UNDO_WEANING")} disabled={busy} className="mt-2 min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 md:hidden"><RotateCcw size={14} className="mr-1 inline"/>Annuler le sevrage</button>}
          {error && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-red-700">
              {error}
            </p>
          )}
          {!compact && !candidate.recentlyWeaned && candidate.needsDryOff && (
            <details className="mt-1 w-fit text-[11px] text-slate-500">
              <summary
                className="cursor-pointer list-none rounded px-1 font-bold tracking-widest hover:bg-slate-100"
                aria-label="Autres actions"
                title="Autres actions"
              >
                ···
              </summary>
              <button
                type="button"
                onClick={() => onManualDryOff(candidate)}
                disabled={busy}
                className="mt-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 font-semibold tracking-normal text-blue-800 disabled:opacity-50"
              >
                Tarir la mère séparément
              </button>
            </details>
          )}
        </div>

        <div className="hidden shrink-0 flex-wrap gap-1.5 md:flex">
          <button
            type="button"
            onClick={() => onQuickAction(candidate, quickAction)}
            disabled={busy}
            className={`min-h-9 rounded-lg px-3 text-xs font-bold text-white disabled:opacity-50 ${
              candidate.recentlyWeaned
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-green-700 hover:bg-green-800"
            }`}
          >
            {busy
              ? "…"
              : candidate.recentlyWeaned
                ? "Annuler"
                : "Sevrer"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function WeaningDryOffPanel({
  initialCandidates,
  thresholdMonths,
  motherReproductionStatuses = {},
  compact = false,
  fullPage = false,
  history = emptyHistory,
  dryOffHistory = emptyDryOff,
}: {
  initialCandidates: WeaningDryOffCandidate[];
  thresholdMonths: number;
  motherReproductionStatuses?: Record<string, EtatGestation>;
  compact?: boolean;
  fullPage?: boolean;
  history?: WeaningHistoryRow[];
  dryOffHistory?: DryOffHistoryRow[];
}) {
  const router = useRouter();
  const [candidates, setCandidates] = useState(initialCandidates);
  const [pageView, setPageView] = useState<PageView>(() => initialCandidates.some(c=>c.needsWeaning&&c.window==="NOW") ? "now" : initialCandidates.some(c=>c.needsWeaning&&c.window==="SOON") ? "soon" : (history.length||initialCandidates.some(c=>c.recentlyWeaned)) ? "done" : "now");
  const [pageNotice, setPageNotice] = useState("");
  const [correction,setCorrection]=useState<CorrectionSelection|null>(null);
  const [correctionSaving,setCorrectionSaving]=useState(false);
  const [correctedDates,setCorrectedDates]=useState<Record<string,string>>({});
  const [manualSelection, setManualSelection] =
    useState<WeaningDryOffCandidate | null>(null);
  const [manualDate, setManualDate] = useState(localDateValue);
  const [busyCalfId, setBusyCalfId] = useState("");
  const [error, setError] = useState<{ calfId: string; message: string } | null>(
    null
  );

  useEffect(() => setCandidates(initialCandidates), [initialCandidates]);

  useEffect(() => {
    const removeExpired = () => {
      const now = Date.now();
      setCandidates((current) =>
        current.filter(
          (candidate) =>
            !candidate.recentlyWeaned ||
            (candidate.reversibleUntil
              ? new Date(candidate.reversibleUntil).getTime() > now
              : false)
        )
      );
    };
    const timer = window.setInterval(removeExpired, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const nowCandidates = useMemo(
    () => candidates.filter((candidate) => candidate.window === "NOW"),
    [candidates]
  );
  const soonCandidates = useMemo(
    () => candidates.filter((candidate) => candidate.window === "SOON"),
    [candidates]
  );
  const activeNowCount = nowCandidates.filter(
    (candidate) => !candidate.recentlyWeaned
  ).length;

  const pageLists = useMemo(() => weaningPageLists(candidates,history.filter(row=>correctedDates[row.id]!==row.weaningDate)),[candidates,history,correctedDates]);
  const averageDays=history.length?Math.round(history.reduce((sum,row)=>sum+row.ageWeaningDays,0)/history.length):null;
  const tabs: {key:PageView; label:string; count:number}[] = [
    {key:"now",label:"À sevrer",count:pageLists.now.length},
    {key:"soon",label:"À prévoir",count:pageLists.soon.length},
    {key:"done",label:"Sevrés",count:pageLists.done.length},
    {key:"dryOff",label:"Mères taries",count:dryOffHistory.length},
  ];

  async function performAction(
    candidate: WeaningDryOffCandidate,
    action: WeaningDryOffAction,
    date?: string
  ) {
    if (busyCalfId) return false;
    setBusyCalfId(candidate.calf.id);
    setError(null);
    setPageNotice("");
    try {
      const response = await fetch("/api/sevrage-tarissement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          calfId: candidate.calf.id,
          action,
          ...(action === "UNDO_WEANING"
            ? {}
            : { date: date ?? new Date().toISOString() }),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error ?? "Enregistrement impossible.");
      }

      const motherDriedOff = Boolean(result.mother?.tarieFaite);
      const progress = result.cycleProgress ?? {};
      setCandidates((current) =>
        current.map((currentCandidate) => {
          if (currentCandidate.cycleId !== candidate.cycleId) {
            return currentCandidate;
          }

          const isTarget = currentCandidate.calf.id === candidate.calf.id;
          const undone = Boolean(result.undone && isTarget);
          const newlyWeaned = Boolean(
            !result.undone && isTarget && result.calf?.sevreFait
          );
          const pending = Number(
            progress.pending ?? currentCandidate.cyclePendingCount
          );
          const weaningDate = newlyWeaned
            ? String(result.calf.dateSevrage)
            : undone
              ? null
              : currentCandidate.calf.weaningDate;

          return {
            ...currentCandidate,
            calf: {
              ...currentCandidate.calf,
              weaned: newlyWeaned
                ? true
                : undone
                  ? false
                  : currentCandidate.calf.weaned,
              weaningDate,
            },
            cycleCalfCount: Number(
              progress.total ?? currentCandidate.cycleCalfCount
            ),
            cycleWeanedCount: Number(
              progress.weaned ?? currentCandidate.cycleWeanedCount
            ),
            cyclePendingCount: pending,
            recentlyWeaned: newlyWeaned
              ? true
              : undone
                ? false
                : currentCandidate.recentlyWeaned,
            reversibleUntil: newlyWeaned
              ? new Date(
                  new Date(String(result.calf.dateSevrage)).getTime() +
                    REVERSIBLE_DURATION_MS
                ).toISOString()
              : undone
                ? null
                : currentCandidate.reversibleUntil,
            automaticDryOffAtWeaning: newlyWeaned
              ? Boolean(result.automaticDryOff)
              : undone
                ? false
                : currentCandidate.automaticDryOffAtWeaning,
            needsWeaning: newlyWeaned
              ? false
              : undone
                ? true
                : currentCandidate.needsWeaning,
            willAutoDryOff:
              !motherDriedOff &&
              pending === 1 &&
              !(newlyWeaned && isTarget),
            needsDryOff: !motherDriedOff,
            mother: {
              ...currentCandidate.mother,
              driedOff: motherDriedOff,
              dryOffDate:
                result.mother?.dateTarie ??
                currentCandidate.mother.dryOffDate,
            },
          };
        })
      );
      if(fullPage) setPageNotice(result.undone ? "Sevrage annulé." : action === "DRY_OFF_ONLY" ? "Tarissement enregistré." : "Sevrage enregistré. Annulation disponible dans Sevrés pendant 12 h.");
      router.refresh();
      return true;
    } catch (caught) {
      setError({
        calfId: candidate.calf.id,
        message:
          caught instanceof Error
            ? caught.message
            : "Enregistrement impossible.",
      });
      return false;
    } finally {
      setBusyCalfId("");
    }
  }

  function openManualDryOff(candidate: WeaningDryOffCandidate) {
    setManualDate(localDateValue());
    setError(null);
    setManualSelection(candidate);
  }

  async function submitManualDryOff() {
    if (!manualSelection) return;
    const saved = await performAction(
      manualSelection,
      "DRY_OFF_ONLY",
      manualDate
    );
    if (saved) setManualSelection(null);
  }

  async function openCorrection(id:string,date:string,label:string){
    setCorrection({id,date,label,plan:null,error:"",loading:true});
    try{
      const res=await fetch("/api/sevrage-tarissement/correction",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"preview",calfId:id,expectedDate:date})});
      const data=await res.json().catch(()=>({}));
      if(!res.ok)throw Error(data.error??"Vérification impossible.");
      setCorrection(c=>c?.id===id?{...c,plan:data,loading:false}:c);
    }catch(e){setCorrection(c=>c?.id===id?{...c,error:e instanceof Error?e.message:"Vérification impossible.",loading:false}:c);}
  }
  async function confirmCorrection(){
    const saved=correction;
    if(!saved?.plan||correctionSaving)return;
    setCorrectionSaving(true);
    try{
      const res=await fetch("/api/sevrage-tarissement/correction",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"apply",calfId:saved.id,expectedDate:saved.date,revision:saved.plan.revision})});
      const data=await res.json().catch(()=>({}));
      if(!res.ok)throw Error(data.error??"Correction impossible.");
      setCorrectedDates(c=>({...c,[saved.id]:saved.date}));
      setCandidates(c=>c.filter(row=>row.calf.id!==saved.id));
      setPageNotice(data.restoreMother?"Sevrage et tarissement automatique annulés.":"Sevrage annulé. Tarissement de la mère inchangé.");
      setCorrection(null);
      router.refresh();
    }catch(e){setCorrection(c=>c?{...c,plan:null,error:e instanceof Error?e.message:"Correction impossible."}:c);}
    finally{setCorrectionSaving(false);}
  }
  function pageLine(candidate:WeaningDryOffCandidate, recordedWeaningDate?:string){
    return <CandidateLine key={candidate.calf.id} candidate={candidate} thresholdMonths={thresholdMonths} soon={candidate.window==="SOON"} busy={busyCalfId===candidate.calf.id} compact={false} dedicated recordedWeaningDate={recordedWeaningDate} motherReproductionStatus={motherReproductionStatuses[candidate.mother.id]} error={error?.calfId===candidate.calf.id?error.message:""} onQuickAction={(selected,action)=>{if(action==="UNDO_WEANING"&&recordedWeaningDate)void openCorrection(selected.calf.id,recordedWeaningDate,animalLabel(selected.calf));else void performAction(selected,action);}} onManualDryOff={openManualDryOff}/>;
  }

  if (!fullPage && candidates.length === 0) return null;

  return (
    <div
      className={
        compact
          ? "rounded-lg border-l-[3px] border-l-cyan-500 bg-cyan-50/50 p-2.5"
          : "space-y-4"
      }
    >
      {fullPage ? (
        <section className="space-y-2" aria-label="Suivi des sevrages">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Filtrer par situation">
            {tabs.map(tab=>(
              <button type="button" key={tab.key} aria-pressed={pageView===tab.key} onClick={()=>{setPageView(tab.key);setPageNotice("");}} className={`min-h-16 rounded-xl border p-2 text-left transition ${pageView===tab.key?"border-emerald-900 bg-emerald-900 text-white":"border-slate-200 bg-white text-slate-800"}`}>
                <strong className="block text-xl leading-tight">{tab.count}</strong><span className="text-xs font-bold">{tab.label}</span>
              </button>
            ))}
          </div>
          {pageNotice&&<p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{pageNotice}</p>}
          {pageView==="done"&&<p className="px-1 text-xs text-slate-600">Veaux de moins d’un an · date de sevrage connue{averageDays!==null? ` · âge moyen : ${formatWeaningAgeDays(averageDays)}` : ""}</p>}
          {pageView==="dryOff"&&<p className="px-1 text-xs text-slate-600">Tarissements des 14 derniers jours</p>}
          <div className="space-y-2" data-weaning-single-list>
            {pageView==="now"&&pageLists.now.map(c=>pageLine(c))}
            {pageView==="soon"&&pageLists.soon.map(c=>pageLine(c))}
            {pageView==="done"&&pageLists.done.map(row=>{
              if(row.kind==="candidate")return pageLine(row.candidate,row.date||undefined);
              const h=row.history;
              return <article key={h.id} className="rounded-lg border border-slate-200 bg-white p-3">
                <WeaningIdentity calf={h} mother={h.motherNutrav?{nutrav:h.motherNutrav,nobovi:h.motherName}:null} birthDate={h.birthDate} weaningDate={h.weaningDate}/>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-700">Sevré le {dateLabel(h.weaningDate)}</p><button type="button" onClick={()=>void openCorrection(h.id,h.weaningDate,animalLabel(h))} className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 hover:bg-slate-50"><RotateCcw size={14} className="mr-1 inline"/>Annuler le sevrage</button></div>
              </article>;
            })}
            {pageView==="dryOff"&&dryOffHistory.map(mere=><article key={mere.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3"><div><Link href={`/troupeau/${mere.nutrav}`} className="text-sm font-extrabold text-amber-800 hover:underline">{animalLabel(mere)}</Link><p className="mt-1 text-xs text-slate-600">Tarie le {dateLabel(mere.dryOffDate)}</p></div><span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800">Mère tarie</span></article>)}
            {tabs.find(t=>t.key===pageView)?.count===0&&<p className="rounded-xl border bg-white p-5 text-center text-sm text-slate-600">{pageView==="now"?"Aucun veau à sevrer maintenant.":pageView==="soon"?"Aucun sevrage à prévoir.":pageView==="done"?"Aucun sevrage daté enregistré.":"Aucun tarissement récent."}</p>}
          </div>
        </section>
      ) : (
        <>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded-lg bg-cyan-100 p-1.5 text-cyan-800">
            <Scissors size={16} />
          </span>
          <div>
            <Link
              href="/troupeau/sevrage"
              className="text-sm font-extrabold text-slate-900 hover:text-green-800 hover:underline"
            >
              Sevrage et tarissement
            </Link>
            <p className="text-[11px] text-slate-500">
              {activeNowCount} à faire maintenant
            </p>
          </div>
        </div>
        <Link
          href="/troupeau/sevrage"
          className="shrink-0 text-[11px] font-bold text-green-800 hover:underline"
        >
          Voir tous les sevrages
        </Link>
      </div>

      {nowCandidates.length > 0 && (
        <div className="mt-2 space-y-2">
          <h2 className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <MilkOff size={15} className="text-blue-700" />À faire maintenant
          </h2>
          {nowCandidates.map((candidate) => (
            <CandidateLine
              key={candidate.calf.id}
              candidate={candidate}
              thresholdMonths={thresholdMonths}
              soon={false}
              busy={busyCalfId === candidate.calf.id}
              compact={compact}
              motherReproductionStatus={
                motherReproductionStatuses[candidate.mother.id]
              }
              error={
                error?.calfId === candidate.calf.id ? error.message : ""
              }
              onQuickAction={(selected, action) =>
                void performAction(selected, action)
              }
              onManualDryOff={openManualDryOff}
            />
          ))}
        </div>
      )}

      {soonCandidates.length > 0 && (
        <details className="group mt-2 rounded-lg border border-slate-200 bg-white">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between px-3 text-xs font-bold text-slate-700">
            Bientôt à prévoir — {soonCandidates.length} veau
            {soonCandidates.length > 1 ? "x" : ""}
            <ChevronDown
              size={15}
              className="text-slate-400 transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="space-y-2 border-t border-slate-100 p-2">
            {soonCandidates.map((candidate) => (
              <CandidateLine
                key={candidate.calf.id}
                candidate={candidate}
                thresholdMonths={thresholdMonths}
                soon
                busy={busyCalfId === candidate.calf.id}
                compact={compact}
                motherReproductionStatus={
                  motherReproductionStatuses[candidate.mother.id]
                }
                error={
                  error?.calfId === candidate.calf.id ? error.message : ""
                }
                onQuickAction={(selected, action) =>
                  void performAction(selected, action)
                }
                onManualDryOff={openManualDryOff}
              />
            ))}
          </div>
        </details>
      )}

        </>
      )}

      {correction&&(
        <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="weaning-correction-title" className="w-full max-w-md rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl">
            <h2 id="weaning-correction-title" className="text-lg font-black text-slate-900">Annuler le sevrage ?</h2>
            <p className="mt-1 text-sm font-bold text-slate-800">{correction.label}</p>
            <p className="text-xs text-slate-600">Enregistré le {dateLabel(correction.date)}</p>
            {correction.loading&&<p role="status" className="mt-3 text-sm text-slate-600">Vérification du sevrage et de la mère…</p>}
            {correction.error&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{correction.error}</p>}
            {correction.plan&&<div className="mt-3 space-y-2 text-sm text-slate-800">
              <p>{correction.plan.active?"Le veau sera de nouveau marqué non sevré.":"L’information historique de cet animal sorti sera corrigée, sans modifier sa sortie."}</p>
              {correction.plan.restoreMother&&correction.plan.mother?<p className="rounded-lg bg-amber-50 p-3">Mère {correction.plan.mother.nutrav} {correction.plan.mother.name??""} : son tarissement automatique lié à ce sevrage sera également annulé.</p>:<p className="rounded-lg bg-slate-50 p-3">Le tarissement de la mère reste inchangé.{correction.plan.motherCurrentlyTarie?" Vérifie son état si elle allaite encore.":""}</p>}
            </div>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={correctionSaving} onClick={()=>setCorrection(null)} className="min-h-11 flex-1 rounded-lg border px-3 text-sm font-bold text-slate-700">Garder le sevrage</button>
              <button type="button" disabled={!correction.plan||correction.loading||correctionSaving} onClick={()=>void confirmCorrection()} className="min-h-11 flex-1 rounded-lg bg-red-700 px-3 text-sm font-bold text-white disabled:opacity-40">{correctionSaving?"Correction…":"Confirmer l’annulation"}</button>
            </div>
          </div>
        </div>
      )}
      {manualSelection && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-dry-off-title"
            className="w-full max-w-md rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="manual-dry-off-title"
                  className="font-extrabold text-slate-900"
                >
                  Tarir uniquement la mère
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Veau : {animalLabel(manualSelection.calf)}
                </p>
                <p className="text-xs text-slate-500">
                  Mère : {animalLabel(manualSelection.mother)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualSelection(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900">
              Seul le tarissement de la mère sera enregistré. Les veaux
              conserveront leur état de sevrage actuel.
            </p>
            <label className="mt-3 block text-xs font-bold text-slate-700">
              Date réalisée
              <input
                type="date"
                value={manualDate}
                max={localDateValue()}
                onChange={(event) => setManualDate(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setManualSelection(null)}
                disabled={Boolean(busyCalfId)}
                className="min-h-11 flex-1 rounded-lg border border-slate-300 text-sm font-semibold text-slate-600"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void submitManualDryOff()}
                disabled={Boolean(busyCalfId) || !manualDate}
                className="min-h-11 flex-1 rounded-lg bg-blue-700 text-sm font-bold text-white disabled:opacity-50"
              >
                {busyCalfId ? "Enregistrement…" : "Confirmer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
