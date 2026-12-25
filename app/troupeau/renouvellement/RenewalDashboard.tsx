"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import type { HerdMaternalRow } from "@/lib/maternal-herd";
import { renewalAdvice, type OwnPerformance } from "@/lib/renewal-decision";
import { ArrowLeft, Check, ChevronRight, Save, Scale, Settings } from "lucide-react";
import {
  buildRenewalGenerationProjection,
  calculateAnnualRenewalNeed,
  countRenewalDecisions,
  groupCandidatesByParent,
  parentDisplay,
  renewalGenerationForDate,
  type CowExitDecision,
  type FirstCalvingAverage,
  type MotherAudit,
  type ParentIdentity,
  type RenewalDecision,
  type RenewalSettings,
  type RenewalStage,
} from "@/lib/herd-renewal";

export interface RenewalCandidate {
  id: string;
  nutrav: string;
  name: string | null;
  birthDate: string;
  category: RenewalStage | "PRESELECTION_GENISSE" | "VELLE";
  categoryLabel: string;
  entryDate: string;
  entrySource: "EXPECTED_CALVING" | "HISTORICAL_AVERAGE";
  mother: ParentIdentity | null;
  father: ParentIdentity | null;
  lastWeight: number | null;
  lastWeightDate: string | null;
  decisionData?: { maternal:HerdMaternalRow|null; motherConflict:boolean; own:OwnPerformance };
}

export interface RenewalMother { id: string; nutrav: string; name: string | null; category: string; automaticExit: boolean }
const date = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
const monthNames = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const stageShortLabels: Record<RenewalStage, string> = { PETITE_GENISSE: "Petites", MOYENNE_GENISSE: "Moyennes", GRANDE_GENISSE: "Grandes" };

function ageLabel(birthDate: string) {
  const months = Math.max(0, Math.floor((Date.now() - new Date(birthDate).getTime()) / (30.44 * 86400000)));
  return months < 24 ? `${months} mois` : `${Math.floor(months / 12)} ans ${months % 12} mois`;
}

function ChoiceButton({ active, children, onClick, tone = "green", disabled = false }: { active: boolean; children: React.ReactNode; onClick: () => void; tone?: "green" | "amber" | "red"; disabled?: boolean }) {
  const activeClass = tone === "red" ? "border-red-600 bg-red-600 text-white" : tone === "amber" ? "border-amber-500 bg-amber-500 text-white" : "border-green-700 bg-green-700 text-white";
  return <button type="button" disabled={disabled} aria-pressed={active} onClick={onClick} className={`min-h-10 rounded-lg border px-2 py-1 text-xs font-bold transition disabled:opacity-60 ${active ? activeClass : "border-gray-200 bg-white text-gray-600"}`}>{children}</button>;
}

export default function RenewalDashboard({ motherAudit, pipelineCandidates, comparisonCandidates=pipelineCandidates, preselectionCount, mothers, firstCalvingAverage, initialSettings, initialCompare=false }: { motherAudit: MotherAudit; pipelineCandidates: RenewalCandidate[]; comparisonCandidates?: RenewalCandidate[]; preselectionCount: number; mothers: RenewalMother[]; firstCalvingAverage: FirstCalvingAverage; initialSettings: RenewalSettings; initialCompare?:boolean }) {
  const petiteCandidates = pipelineCandidates.filter((candidate) => candidate.category === "PETITE_GENISSE");
  const [settings, setSettings] = useState(initialSettings);
  const [candidateDecisions, setCandidateDecisions] = useState<Record<string, RenewalDecision>>(() => Object.fromEntries(comparisonCandidates.map((candidate) => [candidate.id, "NON_DECIDEE"])));
  const [exitDecisions, setExitDecisions] = useState<Record<string, CowExitDecision>>(() => Object.fromEntries(mothers.map((mother) => [mother.id, mother.automaticExit ? "DECIDEE" : "PAS_PREVUE"])));
  const [compare, setCompare] = useState(initialCompare);
  const [view, setView] = useState<"liste" | "pere" | "mere">("liste");
  const [sort, setSort] = useState<"advice" | "age" | "poids" | "naissance" | "pere" | "mere" | "ivv" | "pjv" | "gmq">("advice");
  const [scope,setScope]=useState<"velles"|"preselection"|"selection"|"toutes">("velles");
  const selectionCandidates=comparisonCandidates.filter(c=>c.category==="PETITE_GENISSE"||c.category==="PRESELECTION_GENISSE");
  const eligibleVelles=comparisonCandidates.filter(c=>c.category==="VELLE");
  const preselections=comparisonCandidates.filter(c=>c.category==="PRESELECTION_GENISSE");
  const displayedCandidates=scope==="velles"?eligibleVelles:scope==="preselection"?preselections:scope==="selection"?selectionCandidates:comparisonCandidates;
  const router=useRouter();
  const [selectionNotice,setSelectionNotice]=useState("");
  function onPreselectionSaved(candidate:RenewalCandidate,selected:boolean){setSelectionNotice(`${candidate.nutrav} ${candidate.name??""} : ${selected?"présélection enregistrée":"revenue en velle"}`);router.refresh();}
  const [selectedGeneration, setSelectedGeneration] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const { undecided, kept, review, rejected } = countRenewalDecisions(Object.fromEntries(displayedCandidates.map(c=>[c.id,candidateDecisions[c.id]??"NON_DECIDEE"])));
  const plannedExits = mothers.filter((mother) => exitDecisions[mother.id] === "DECIDEE").length;
  const annualNeed = calculateAnnualRenewalNeed(settings.targetMothers, settings.renewalRatePercent);
  const generationOf = (candidate: RenewalCandidate) => renewalGenerationForDate(candidate.entryDate, settings.renewalGenerationStartMonth);
  const entries = pipelineCandidates.map((candidate) => ({ id: candidate.id, entryDate: candidate.entryDate, included: candidate.category !== "PETITE_GENISSE" || candidateDecisions[candidate.id] === "GARDER" }));
  const generations = buildRenewalGenerationProjection({ currentDate: new Date(), generationStartMonth: settings.renewalGenerationStartMonth, currentMothers: motherAudit.total, targetMothers: settings.targetMothers, entries, identifiedExitsCurrentGeneration: plannedExits });
  const selectionGap = petiteCandidates.length - annualNeed;
  const adviceOf=(candidate:RenewalCandidate)=>renewalAdvice(candidate.decisionData?.maternal,candidate.decisionData?.motherConflict);

  const sorted = useMemo(() => [...displayedCandidates].sort((a, b) => {
    const compare=(x:number|null|undefined,y:number|null|undefined,desc=false)=>x==null?(y==null?0:1):y==null?-1:desc?y-x:x-y;
    if(sort==="advice"){const rank={priority:0,positive:1,review:2,insufficient:3};return rank[adviceOf(a).level]-rank[adviceOf(b).level]||a.birthDate.localeCompare(b.birthDate);}
    if(sort==="ivv")return compare((a.decisionData?.maternal?.ivvCount??0)>=2?a.decisionData?.maternal?.ivv:null,(b.decisionData?.maternal?.ivvCount??0)>=2?b.decisionData?.maternal?.ivv:null);
    if(sort==="pjv")return compare((a.decisionData?.maternal?.payableCount??0)>=2?a.decisionData?.maternal?.pjv:null,(b.decisionData?.maternal?.payableCount??0)>=2?b.decisionData?.maternal?.pjv:null,true);
    if(sort==="gmq")return compare(a.decisionData?.own.gmq,b.decisionData?.own.gmq,true);
    if (sort === "poids") return (b.lastWeight ?? -1) - (a.lastWeight ?? -1);
    if (sort === "naissance") return a.birthDate.localeCompare(b.birthDate);
    if (sort === "pere") return parentDisplay(a.father, "father").localeCompare(parentDisplay(b.father, "father"), "fr");
    if (sort === "mere") return parentDisplay(a.mother, "mother").localeCompare(parentDisplay(b.mother, "mother"), "fr");
    return a.birthDate.localeCompare(b.birthDate);
  }), [displayedCandidates, sort]);
  const groups = view === "pere" ? groupCandidatesByParent(sorted, (candidate) => candidate.father, "Père inconnu") : groupCandidatesByParent(sorted, (candidate) => candidate.mother, "Mère inconnue");

  async function saveSettings() {
    setSaving(true); setMessage("");
    const response = await fetch("/api/renouvellement-config", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
    setSaving(false); setMessage(response.ok ? "Réglages enregistrés." : "Impossible d’enregistrer les réglages.");
  }

  if (compare) return <div className="space-y-3">
    <button type="button" onClick={() => setCompare(false)} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-3 text-sm font-bold text-gray-700 shadow-sm"><ArrowLeft size={16} /> Renouvellement</button>
    <div className="sticky top-2 z-20 rounded-xl border border-green-200 bg-white/95 p-3 shadow-lg backdrop-blur">
      <div className="flex items-center justify-between"><strong>{displayedCandidates.length} {scope==="velles"?"velles à étudier":"génisses à comparer"}</strong><span className="text-xs text-gray-500">Repère : {annualNeed}</span></div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs"><span className="rounded-full bg-gray-100 px-2 py-1 font-bold text-gray-700">{undecided} à décider</span><span className="rounded-full bg-green-100 px-2 py-1 font-bold text-green-800">{kept} gardée{kept > 1 ? "s" : ""}</span><span className="rounded-full bg-amber-100 px-2 py-1 font-bold text-amber-800">{review} à revoir</span><span className="rounded-full bg-red-100 px-2 py-1 font-bold text-red-800">{rejected} sortie{rejected > 1 ? "s" : ""}</span></div>
    </div>
    <div className="flex flex-wrap gap-2 rounded-xl bg-white p-2 shadow-sm">
      <ChoiceButton active={scope==="velles"} onClick={()=>setScope("velles")}>Velles à choisir ({eligibleVelles.length})</ChoiceButton><ChoiceButton active={scope==="preselection"} onClick={()=>setScope("preselection")}>Présélection ({preselections.length})</ChoiceButton><ChoiceButton active={scope==="selection"} onClick={()=>setScope("selection")}>Déjà sélectionnées</ChoiceButton><ChoiceButton active={scope==="toutes"} onClick={()=>setScope("toutes")}>Toutes les générations</ChoiceButton>
      {(["liste", "pere", "mere"] as const).map((item) => <ChoiceButton key={item} active={view === item} onClick={() => setView(item)}>{item === "liste" ? "Candidates" : item === "pere" ? "Par père" : "Par mère"}</ChoiceButton>)}
      <label className="ml-auto flex items-center gap-1 text-xs text-gray-500">Trier<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="min-h-10 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-700"><option value="advice">Pistes prioritaires</option><option value="age">Âge</option><option value="poids">Poids</option><option value="naissance">Naissance</option><option value="pere">Père</option><option value="mere">Mère</option><option value="ivv">IVV mère</option><option value="pjv">PJV des veaux</option><option value="gmq">GMQ propre</option></select></label>
    </div>
    {selectionNotice&&<div role="status" className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 p-2 text-xs font-bold text-emerald-900"><span>{selectionNotice}</span><button type="button" className="underline" onClick={()=>setScope("preselection")}>Voir mes présélections</button></div>}
    {sorted.length===0&&<p className="rounded-xl bg-white p-3 text-sm text-gray-600">Aucun animal dans ce groupe. Choisis un autre filtre.</p>}
    {view === "liste" ? <div className="space-y-2">{sorted.map((candidate) => <CandidateCard key={candidate.id} candidate={candidate} decision={candidateDecisions[candidate.id]??"NON_DECIDEE"} onPreselectionSaved={onPreselectionSaved} onDecision={(decision) => setCandidateDecisions((current) => ({ ...current, [candidate.id]: decision }))} />)}</div>
      : <div className="space-y-3">{groups.map((group) => <section key={group.key} className="space-y-2"><h3 className="px-1 text-sm font-black text-gray-800">{group.label} — {group.candidates.length} fille{group.candidates.length > 1 ? "s" : ""}</h3>{group.candidates.map((candidate) => <CandidateCard key={candidate.id} candidate={candidate} decision={candidateDecisions[candidate.id]??"NON_DECIDEE"} onPreselectionSaved={onPreselectionSaved} onDecision={(decision) => setCandidateDecisions((current) => ({ ...current, [candidate.id]: decision }))} />)}</section>)}</div>}
  </div>;

  return <div className="space-y-3">
    <section className="rounded-2xl bg-gradient-to-br from-emerald-900 to-green-700 p-3 text-white shadow-sm">
      <div className="grid grid-cols-3 divide-x divide-white/20 text-center"><DashboardNumber value={motherAudit.total} label="Mères" /><DashboardNumber value={plannedExits} label="À sortir" /><DashboardNumber value={annualNeed} label="Renouvellement" suffix="/ génération" /></div>
      <div className="mt-3 flex items-center justify-between border-t border-white/20 pt-2 text-xs text-emerald-50"><span>Objectif : <strong>{settings.targetMothers}</strong></span><details className="relative"><summary className="cursor-pointer list-none rounded-full bg-white/15 px-2.5 py-1 font-bold"><Settings size={13} className="mr-1 inline" />Réglages</summary><div className="absolute right-0 z-30 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-xl bg-white p-3 text-gray-800 shadow-xl"><div className="grid grid-cols-2 gap-2"><NumberField label="Objectif mères" value={settings.targetMothers} onChange={(value) => setSettings((current) => ({ ...current, targetMothers: value }))} /><NumberField label="Renouvellement %" value={settings.renewalRatePercent} onChange={(value) => setSettings((current) => ({ ...current, renewalRatePercent: value }))} /></div><label className="mt-3 block text-[11px] font-bold text-gray-600">Début de la campagne de renouvellement<select value={settings.renewalGenerationStartMonth} onChange={(event) => setSettings((current) => ({ ...current, renewalGenerationStartMonth: Number(event.target.value) }))} className="mt-1 min-h-10 w-full rounded-lg border border-gray-200 bg-white px-2 text-sm font-bold text-gray-900">{monthNames.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}</select></label><button type="button" disabled={saving} onClick={saveSettings} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1 rounded-lg bg-green-700 px-3 text-xs font-bold text-white disabled:opacity-50"><Save size={14} /> Enregistrer</button>{message && <p className="mt-1 text-center text-xs font-medium text-gray-600">{message}</p>}</div></details></div>
    </section>

    <section className="rounded-2xl border border-emerald-200 bg-white p-3 shadow-sm"><p className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Aide au choix des futures mères</p><div className="mt-1 flex items-center justify-between gap-2"><div><strong className="text-2xl font-black text-gray-950">{eligibleVelles.length}</strong><span className="ml-1 text-sm font-bold text-gray-700">velles à étudier</span><p className="text-xs text-gray-600">Atouts et vigilance selon les données réelles</p></div><button type="button" onClick={()=>{setScope("velles");setSort("advice");setCompare(true);}} className="min-h-12 rounded-xl bg-emerald-800 px-3 text-sm font-black text-white">Quelles garder ?</button></div><p className="mt-2 text-xs text-gray-500">Propositions, pas de décision automatique. Index génétiques à récupérer.</p></section><section className="rounded-2xl border border-lime-200 bg-lime-50 p-3"><p className="text-[11px] font-black uppercase tracking-wider text-lime-800">Sélection en cours</p><div className="mt-1 flex items-end justify-between gap-3"><div><strong className="text-2xl font-black text-gray-950">{petiteCandidates.length}</strong><span className="ml-1 text-sm font-bold text-gray-700">petites génisses</span><p className="text-xs text-gray-600">Repère : {annualNeed}</p></div><button type="button" onClick={() => {setScope("selection");setCompare(true);}} className="min-h-10 rounded-xl bg-green-700 px-4 text-sm font-black text-white">Comparer</button></div><p className={`mt-2 text-sm font-bold ${selectionGap < 0 ? "text-red-700" : selectionGap > 0 ? "text-orange-700" : "text-green-700"}`}>{selectionGap > 0 ? `${selectionGap} à écarter environ` : selectionGap < 0 ? `${Math.abs(selectionGap)} candidate${Math.abs(selectionGap) > 1 ? "s" : ""} manquante${Math.abs(selectionGap) > 1 ? "s" : ""}` : "Repère atteint"}</p></section>

    <section className="rounded-xl bg-white p-3 shadow-sm"><p className="text-sm font-black text-gray-900">Mères présentes : {motherAudit.total}</p><p className="text-xs text-gray-500">1er vêlage typique : <strong>{firstCalvingAverage.medianMonths.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mois</strong> · {firstCalvingAverage.sampleSize} référence{firstCalvingAverage.sampleSize > 1 ? "s" : ""}</p><details className="mt-2 text-xs"><summary className="cursor-pointer font-bold text-green-700">Voir le détail</summary><div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-gray-50 p-2 text-gray-600"><span>Vaches</span><strong className="text-right">{motherAudit.cows}</strong><span>À engraisser</span><strong className="text-right">{motherAudit.toFatten}</strong><span>En engraissement</span><strong className="text-right">{motherAudit.fattening}</strong><span>Moyenne 1er vêlage</span><strong className="text-right">{firstCalvingAverage.averageMonths.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mois</strong>{motherAudit.inconsistentIds.length > 0 && <><span className="text-red-700">Incohérences à vérifier</span><strong className="text-right text-red-700">{motherAudit.inconsistentIds.length}</strong></>}</div>{firstCalvingAverage.fallback && <p className="mt-1 text-gray-500">Faute de références fiables, l’estimation utilise 36 mois.</p>}</details></section>

    <section><div className="mb-2 flex items-center justify-between"><h2 className="font-black text-gray-900">Mes générations</h2><span className="text-[11px] text-gray-500">Campagne dès {monthNames[settings.renewalGenerationStartMonth - 1].toLowerCase()}</span></div><div className="flex snap-x gap-2 overflow-x-auto pb-1">{generations.map((generation) => { const candidates = petiteCandidates.filter((candidate) => generationOf(candidate) === generation.generation).length; const isSelection = candidates > 0 && generation.entries === 0; return <button key={generation.generation} type="button" onClick={() => setSelectedGeneration(selectedGeneration === generation.generation ? null : generation.generation)} className={`min-w-[10.5rem] snap-start rounded-xl border p-3 text-left shadow-sm ${selectedGeneration === generation.generation ? "border-green-600 bg-green-50" : "border-gray-100 bg-white"}`}><span className="text-[11px] font-black uppercase text-gray-500">Gén. {generation.generation}</span><p className="mt-1 text-lg font-black text-gray-950">{isSelection ? `${candidates} candidates` : `${generation.entries} futures mères`}</p><p className={`mt-1 text-xs font-bold ${generation.remainingExits > 0 ? "text-orange-700" : "text-green-700"}`}>{isSelection ? "Sélection en cours" : generation.remainingExits > 0 ? `${generation.remainingExits} sorties à prévoir` : "Équilibre identifié"}</p><span className="mt-2 inline-flex items-center text-[11px] text-gray-500">Détail <ChevronRight size={12} /></span></button>; })}</div>{selectedGeneration !== null && <GenerationDetail generation={selectedGeneration} candidates={pipelineCandidates.filter((candidate) => generationOf(candidate) === selectedGeneration)} summary={generations.find((generation) => generation.generation === selectedGeneration)} startMonth={settings.renewalGenerationStartMonth} />}</section>

    <section className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center gap-1 text-center"><PipelineStep label="Petites" value={petiteCandidates.length} /><ChevronRight size={16} className="shrink-0 text-gray-300" /><PipelineStep label="Moyennes" value={pipelineCandidates.filter((candidate) => candidate.category === "MOYENNE_GENISSE").length} /><ChevronRight size={16} className="shrink-0 text-gray-300" /><PipelineStep label="Grandes" value={pipelineCandidates.filter((candidate) => candidate.category === "GRANDE_GENISSE").length} /><ChevronRight size={16} className="shrink-0 text-gray-300" /><PipelineStep label="Vaches" value={motherAudit.total} /></div>{preselectionCount > 0 && <p className="mt-2 text-center text-[11px] font-semibold text-amber-700">Présélections à venir : {preselectionCount}</p>}</section>

    <details className="rounded-xl bg-white shadow-sm"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3 font-bold text-gray-900">Vaches susceptibles de sortir <span className="text-sm text-gray-500">{plannedExits} prévue{plannedExits > 1 ? "s" : ""}</span></summary><div className="space-y-2 border-t border-gray-100 p-3">{mothers.map((mother) => <div key={mother.id} className="rounded-lg border border-gray-100 p-2"><div className="flex items-center justify-between gap-2"><p className="font-bold text-gray-900">{mother.nutrav} <span className="font-medium text-gray-600">{mother.name}</span></p>{mother.automaticExit && <span className="rounded-full bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700">Sortie prévue</span>}</div><div className="mt-2 flex flex-wrap gap-1.5"><ChoiceButton disabled={mother.automaticExit} active={exitDecisions[mother.id] === "DECIDEE"} tone="red" onClick={() => setExitDecisions((current) => ({ ...current, [mother.id]: "DECIDEE" }))}>Réforme décidée</ChoiceButton><ChoiceButton disabled={mother.automaticExit} active={exitDecisions[mother.id] === "A_SURVEILLER"} tone="amber" onClick={() => setExitDecisions((current) => ({ ...current, [mother.id]: "A_SURVEILLER" }))}>À surveiller</ChoiceButton><ChoiceButton disabled={mother.automaticExit} active={exitDecisions[mother.id] === "PAS_PREVUE"} onClick={() => setExitDecisions((current) => ({ ...current, [mother.id]: "PAS_PREVUE" }))}>Pas prévue</ChoiceButton></div></div>)}</div></details>
    <p className="px-2 text-center text-[11px] text-gray-500">Les avis Garder / À revoir / Sortir sont temporaires. La présélection, elle, est enregistrée.</p>
  </div>;
}

function CandidateCard({ candidate, decision, onDecision,onPreselectionSaved }: { candidate: RenewalCandidate; decision: RenewalDecision; onDecision: (decision: RenewalDecision) => void;onPreselectionSaved:(candidate:RenewalCandidate,selected:boolean)=>void }) { return <article className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm"><div className="flex items-start justify-between gap-2"><div><h3 className="font-black text-gray-900"><Link className="text-emerald-950 underline decoration-emerald-200 underline-offset-2" href={"/troupeau/"+encodeURIComponent(candidate.nutrav)+"?onglet=performances&returnTo="+encodeURIComponent("/troupeau/renouvellement?vue=choix")}>{candidate.nutrav} {candidate.name}</Link></h3><p className="text-xs text-gray-500">Entrée estimée {date.format(new Date(candidate.entryDate))} · {candidate.categoryLabel}</p></div>{candidate.lastWeight !== null && <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 text-xs font-bold text-blue-800"><Scale size={13} /> {candidate.lastWeight} kg</span>}</div><div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-gray-700"><p><span className="text-gray-400">Mère :</span> {parentDisplay(candidate.mother, "mother")}</p><p><span className="text-gray-400">Père :</span> {parentDisplay(candidate.father, "father")}</p><p>{ageLabel(candidate.birthDate)}</p><p>{candidate.lastWeightDate ? `Pesée ${date.format(new Date(candidate.lastWeightDate))}` : "Pas de pesée"}</p></div><CandidateAdvice candidate={candidate}/><details className="mt-2"><summary className="cursor-pointer text-xs font-bold text-emerald-800">Voir les performances détaillées</summary><CandidateEvidence candidate={candidate}/></details>{candidate.category==="VELLE"||candidate.category==="PRESELECTION_GENISSE"?<PreselectionAction candidate={candidate} onSaved={onPreselectionSaved}/>:<>{decision === "NON_DECIDEE" && <p className="mt-2 text-xs font-bold text-gray-500">À décider</p>}<div className="mt-2 grid grid-cols-3 gap-1.5"><ChoiceButton active={decision === "GARDER"} onClick={() => onDecision("GARDER")}><Check size={12} className="inline" /> Garder</ChoiceButton><ChoiceButton active={decision === "A_REVOIR"} tone="amber" onClick={() => onDecision("A_REVOIR")}>À revoir</ChoiceButton><ChoiceButton active={decision === "SORTIR"} tone="red" onClick={() => onDecision("SORTIR")}>Sortir</ChoiceButton></div></>}</article>; }
function GenerationDetail({ generation, candidates, summary, startMonth }: { generation: number; candidates: RenewalCandidate[]; summary: ReturnType<typeof buildRenewalGenerationProjection>[number] | undefined; startMonth: number }) { const endMonth = startMonth === 1 ? 12 : startMonth - 1; const endYear = startMonth === 1 ? generation : generation + 1; return <div className="mt-2 rounded-xl border border-green-100 bg-white p-3 text-xs shadow-sm"><p className="font-black text-gray-900">Génération {generation}</p><p className="text-gray-500">Du 1er {monthNames[startMonth - 1].toLowerCase()} {generation} au dernier jour de {monthNames[endMonth - 1].toLowerCase()} {endYear}</p><div className="mt-2 flex flex-wrap gap-1.5">{(["PETITE_GENISSE", "MOYENNE_GENISSE", "GRANDE_GENISSE"] as RenewalStage[]).map((stage) => <span key={stage} className="rounded-full bg-gray-100 px-2 py-1 font-bold text-gray-700">{stageShortLabels[stage]} {candidates.filter((candidate) => candidate.category === stage).length}</span>)}</div>{summary && <p className="mt-2 text-gray-700">{summary.entries} entrée{summary.entries > 1 ? "s" : ""} retenue{summary.entries > 1 ? "s" : ""} · {summary.identifiedExits} sortie{summary.identifiedExits > 1 ? "s" : ""} identifiée{summary.identifiedExits > 1 ? "s" : ""} · <strong>{summary.remainingExits} encore à prévoir</strong></p>}</div>; }
function DashboardNumber({ value, label, suffix }: { value: number; label: string; suffix?: string }) { return <div className="px-1"><p className="text-[10px] font-black uppercase tracking-wide text-emerald-100">{label}</p><p className="text-2xl font-black">{value}</p>{suffix && <p className="text-[9px] text-emerald-100">{suffix}</p>}</div>; }
function PipelineStep({ label, value }: { label: string; value: number }) { return <div className="min-w-0 flex-1"><p className="text-lg font-black text-gray-900">{value}</p><p className="truncate text-[10px] font-bold text-gray-500">{label}</p></div>; }
function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { return <label className="min-w-0 text-[11px] font-bold text-gray-600">{label}<input type="number" min="0" value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-1 min-h-10 w-full min-w-0 rounded-lg border border-gray-200 px-2 text-base font-bold text-gray-900 outline-none focus:border-green-600" /></label>; }

function CandidateEvidence({candidate}:{candidate:RenewalCandidate}){
 const data=candidate.decisionData,m=data?.maternal;
 const v=(x:number|null|undefined,unit="")=>x==null?"—":Math.round(x).toLocaleString("fr-FR")+unit;
 return <div className="mt-3 space-y-2 border-t border-gray-100 pt-2">
  <p className="text-xs font-black text-emerald-950">Performances de la mère</p>
  {data?.motherConflict?<p className="rounded bg-amber-50 p-2 text-xs text-amber-900">Filiation contradictoire : aucune performance attribuée.</p>:m?<><div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
    <EvidenceMetric label="IVV" value={v(m.ivv," j")} detail={m.ivvCount+" intervalle(s)"}/>
    <EvidenceMetric label="Veaux vivants" value={v(m.living)} detail={m.knownBirths+"/"+m.births+" connus"}/>
    <EvidenceMetric label="PJV payable" value={v(m.pjv," g/j")} detail={m.payableCount+" veau(x)"+(m.lotCount?" · "+m.lotCount+" lots exclus":"")}/>
    <EvidenceMetric label="Vêlages difficiles" value={m.knownDifficult?m.difficult+"/"+m.knownDifficult:"—"} detail={m.knownBirths?m.loss+" perte(s) connue(s)":"Pertes non renseignées"}/>
  </div><div className="flex flex-wrap gap-2 text-xs"><span>Veaux vendus : <strong>{m.soldCount}</strong></span>{m.growth!==null&&<span>Croissance vs comparables : <strong>{m.growth>=0?"+":""}{Math.round(m.growth)} %</strong></span>}{m.uncertainLinks>0&&<span className="text-amber-800">{m.uncertainLinks} lien(s) à vérifier</span>}<Link className="ml-auto font-bold text-emerald-800 underline" href={"/troupeau/"+encodeURIComponent(m.nutrav)+"?onglet=performances&perf=bilan&perfPeriode=career"}>Bilan de la mère</Link></div></>:<p className="text-xs text-gray-500">Aucune performance maternelle reliée. Ce n’est pas un mauvais résultat.</p>}
  <p className="text-xs font-black text-emerald-950">Génisse elle-même</p><div className="grid grid-cols-2 gap-1.5"><EvidenceMetric label="Dernière pesée" value={v(data?.own.weight," kg")} detail={data?.own.ageDays==null?"Non renseignée":"À "+data.own.ageDays+" j"}/><EvidenceMetric label="GMQ réel entre pesées" value={v(data?.own.gmq," g/j")} detail={data?.own.gmqDays==null?"Pas de période mesurée":data.own.gmqDays+" j"}/></div>
  <details className="rounded-lg bg-gray-50 px-2 py-2 text-xs"><summary className="cursor-pointer font-bold text-gray-700">Génétique · index officiels non importés</summary><p className="mt-1 text-gray-600">RENOUV, IVMAT, IFNAIS, ALait et AVel pourront être ajoutés à partir des évaluations IBOVAL identifiées, avec leur date et coefficient de détermination. Les performances de la mère ne sont pas un index génétique.</p></details>
 </div>;
}
function EvidenceMetric({label,value,detail}:{label:string;value:string;detail:string}){return <div className="rounded-lg bg-emerald-50/60 p-2"><p className="text-[11px] text-gray-600">{label}</p><p className="font-black text-emerald-950">{value}</p><p className="text-[10px] text-gray-500">{detail}</p></div>;}

function CandidateAdvice({candidate}:{candidate:RenewalCandidate}){
 const a=renewalAdvice(candidate.decisionData?.maternal,candidate.decisionData?.motherConflict);
 const colors={priority:"bg-emerald-100 text-emerald-900",positive:"bg-teal-50 text-teal-900",review:"bg-amber-100 text-amber-900",insufficient:"bg-gray-100 text-gray-600"};
 const labels={priority:"À regarder en priorité",positive:"Atout repéré",review:"À examiner",insufficient:"Données à compléter"};
 return <div className="mt-2 space-y-1"><span className={"inline-flex rounded-full px-2 py-1 text-xs font-bold "+colors[a.level]}>{labels[a.level]}</span>{a.strengths.slice(0,3).map(s=><p key={s} className="text-xs font-semibold text-emerald-800">+ {s}</p>)}{a.warnings.map(s=><p key={s} className="text-xs font-semibold text-amber-800">À vérifier : {s}</p>)}{a.missing.length>0&&<p className="text-[11px] text-gray-500">{a.missing.join(" · ")}</p>}<p className="text-[11px] text-gray-500">Génétique non renseignée · avis provisoire</p></div>;
}

function PreselectionAction({candidate,onSaved}:{candidate:RenewalCandidate;onSaved:(candidate:RenewalCandidate,selected:boolean)=>void}){
 const selected=candidate.category==="PRESELECTION_GENISSE";
 const [saving,setSaving]=useState(false),[error,setError]=useState("");
 const [applied,setApplied]=useState(false);
 useEffect(()=>{setApplied(false);},[candidate.category]);
 async function change(){
  setSaving(true);setError("");
  try{
   const r=await fetch("/api/renouvellement-preselection",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:candidate.id,action:selected?"retirer":"preselectionner"})});
   const data=await r.json().catch(()=>null);
   if(!r.ok||!data?.success)throw Error(data?.error??"Présélection non enregistrée.");
   setApplied(true);onSaved(candidate,!selected);
  }catch(e){setError(e instanceof Error?e.message:"Présélection non enregistrée.");}finally{setSaving(false);}
 }
 return <div className="mt-2 space-y-1"><button type="button" disabled={saving||applied} onClick={change} className={"min-h-12 w-full rounded-xl px-3 text-sm font-bold disabled:opacity-50 "+(selected?"border border-amber-300 bg-amber-50 text-amber-900":"bg-emerald-800 text-white")}>{saving?"Enregistrement…":applied?"Enregistré":selected?"Retirer de la présélection":"Mettre en présélection"}</button>{selected&&<p className="text-center text-[11px] font-semibold text-amber-800">Présélectionnée · pas encore petite génisse</p>}{error&&<p role="alert" className="text-xs text-red-700">{error}</p>}</div>;
}
