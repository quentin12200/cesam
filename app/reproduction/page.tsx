"use client";

import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";

import { Fragment, useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { addDays, addMonths, differenceInCalendarDays, differenceInCalendarMonths, differenceInDays } from "date-fns";
import { getEtatGestation, getBadgeClass, getEtatLabel, formatDate, VELAGE_IMMINENT_COLORS } from "@/lib/utils";
import Link from "next/link";
import {
  RefreshCw, CheckCircle,
  Settings, Printer, Users, MoreHorizontal, Eye, Search, CalendarDays, ScanLine, ChevronDown,
} from "lucide-react";
import ReproductionStatusEditor from "@/components/ReproductionStatusEditor";
import type { EtatGestation as EtatGestationPartage } from "@/lib/utils";
import ReproScrollRestorer from "./ReproScrollRestorer";
import { ACTION_VISUALS } from "@/components/action-visuals";
import TroupeauTabs from "@/components/TroupeauTabs";
import { buildSaillieFollowUp } from "@/lib/saillie-follow-up";
import {
  VOICE_REPRODUCTION_STORAGE_KEY,
  type VoiceReproductionDraft,
} from "@/lib/voice-actions";
import { normalizeSearch } from "@/lib/fuzzy-search";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import ReproductionListBadge from "@/app/components/ReproductionListBadge";
import EchoFieldSessionModal, { type EchoSessionCow } from "./EchoFieldSessionModal";

type EtatGestation = "GRIS" | "JAUNE" | "VERT" | "ROUGE" | "ROSE" | "REPOS";

interface VacheRepro {
  id: string;
  nutrav: string;
  nobovi: string | null;
  danais: string;
  derniereSaillie: string | null;
  gestationEtat: string | null;
  dateVelagePrevue: string | null;
  dernierVelage: string | null;
  saillieId: string | null;
  saillieType: string | null;
  taureauNom: string | null;
  derniereChaleur: string | null;
  aEchographier: boolean;
  echoRequestOrigine: "AUTOMATIQUE" | "MANUELLE" | null;
  echoRequestMotif: string | null;
  echoStatusLabel: "Bientôt prête pour l’échographie" | "À échographier" | null;
  echoCountdown: string | null;
  echoSortGroup: number | null;
  echoDueDate: string | null;
  estGenisse: boolean;
  categorie: string | null;
  reproductionEtatManuel: EtatGestation | null;
  reproductionEtatPrecedent: EtatGestation | null;
  reproductionEtatModifieAt: string | null;
}

interface Taureau {
  id: string;
  nupere: string;
  nopere: string | null;
  present: boolean;
  traper: string | null;
}

type FilterEtat = "A_FAIRE" | "PRIORITES" | "TOUS" | EtatGestation;

const filterLabels: Record<FilterEtat, string> = {
  A_FAIRE: "À faire", PRIORITES: "Priorités", TOUS: "Toutes", GRIS: "Saillies récentes", JAUNE: "À échographier",
  VERT: "Gestante", ROUGE: "Vide", ROSE: "Vêlages proches", REPOS: "Repos",
};

const reproductionCardStates: Record<EtatGestation, { label: string; border: string; text: string }> = {
  VERT: { label: "Gestante", border: "border-l-green-500", text: "text-green-700" },
  ROUGE: { label: "Vide", border: "border-l-red-400", text: "text-red-700" },
  JAUNE: { label: "À écho", border: "border-l-amber-400", text: "text-amber-700" },
  REPOS: { label: "Repos post-vêlage", border: "border-l-sky-400", text: "text-sky-700" },
  ROSE: { label: "Imminent", border: "border-l-orange-400", text: VELAGE_IMMINENT_COLORS.text },
  GRIS: { label: "Saillie récente", border: "border-l-slate-300", text: "text-slate-600" },
};

const priorityLabels = {
  DEPASSE: "Termes dépassés",
  VELAGE: "Prochains vêlages",
  ECHO: "Échographies à suivre",
  CHALEUR: "Chaleurs à surveiller",
} as const;

const priorityOrder = ["DEPASSE", "VELAGE", "ECHO", "CHALEUR"] as const;
type ReproPriority = keyof typeof priorityLabels;

function reproPriority(vache: VacheRepro & { etat: EtatGestation }, terme: number | null, chaleur: number | null): ReproPriority | null {
  if (vache.etat === "ROSE" && terme !== null) return terme < 0 ? "DEPASSE" : "VELAGE";
  if (vache.aEchographier) return "ECHO";
  const chaleurDate = vache.derniereChaleur ? new Date(vache.derniereChaleur) : null;
  if (!chaleurDate || chaleur === null || (vache.etat !== "ROUGE" && vache.etat !== "GRIS")
    || (vache.dernierVelage && chaleurDate <= new Date(vache.dernierVelage))) return null;

  const retourPossible = chaleur >= 19 && chaleur <= 21;
  const chaleurRecente = chaleur >= 0 && chaleur <= 2
    && (!vache.derniereSaillie || chaleurDate > new Date(vache.derniereSaillie));
  if (retourPossible || chaleurRecente) return "CHALEUR";
  return null;
}

function echoGroup(vache: VacheRepro) {
  if (vache.echoStatusLabel === "À échographier") return "Échos prêtes";
  return vache.echoDueDate ? "Échos à préparer" : "Échos sans date";
}

function formatReproRelativeDate(date: Date, now: Date): string {
  const ecart = differenceInCalendarDays(date, now);
  if (ecart === 0) return "Aujourd’hui";

  const [debut, fin] = ecart < 0 ? [date, now] : [now, date];
  let mois = differenceInCalendarMonths(fin, debut);
  if (differenceInCalendarDays(fin, addMonths(debut, mois)) < 0) mois--;
  const jours = differenceInCalendarDays(fin, addMonths(debut, mois));
  const duree = [
    mois > 0 ? `${mois} mois` : null,
    jours > 0 ? `${jours} jour${jours > 1 ? "s" : ""}` : null,
  ].filter(Boolean).join(" et ");

  return `${ecart < 0 ? "Il y a" : "Dans"} ${duree}`;
}

function ReproEventDate({ date, now }: { date: string; now: Date }) {
  const eventDate = new Date(date);
  if (!Number.isFinite(eventDate.getTime())) return null;

  return (
    <>
      <span className="font-bold text-emerald-950">{formatReproRelativeDate(eventDate, now)}</span>
      {" "}
      <time className="whitespace-nowrap text-xs font-medium text-slate-600" dateTime={date}>{formatDateCompacte(eventDate)}</time>
    </>
  );
}

function CowReproTimeline({ vache, now }: { vache: VacheRepro & { etat: EtatGestation }; now: Date }) {
  const etapes = [
    { label: "Dernier vêlage", date: vache.dernierVelage },
    { label: "Chaleur observée", date: vache.derniereChaleur },
    { label: vache.saillieType === "IA" ? "Insémination" : "Saillie", date: vache.derniereSaillie, detail: vache.taureauNom },
    { label: "Écho à prévoir", date: vache.aEchographier ? vache.echoDueDate : null },
    { label: "Terme prévu", date: vache.etat === "VERT" || vache.etat === "ROSE" ? vache.dateVelagePrevue : null },
  ].flatMap((step) => step.date ? [{ ...step, date: step.date }] : [])
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (etapes.length === 0) return null;
  return (
    <details className="mt-1 border-t border-emerald-100 print:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-emerald-900 [&::-webkit-details-marker]:hidden">
        <ChevronDown size={16} aria-hidden="true" /> Frise repro
      </summary>
      <ol className="flex flex-wrap gap-x-5 gap-y-3 pb-3">
        {etapes.map((step) => (
          <li key={step.label} className="border-l-2 border-emerald-200 pl-2.5">
            <p className="text-sm font-medium text-slate-600">{step.label}</p>
            <div className="flex flex-col text-sm">
              <ReproEventDate date={step.date} now={now} />
            </div>
            {step.detail && <p className="text-sm text-slate-600">{step.detail}</p>}
          </li>
        ))}
      </ol>
    </details>
  );
}

const ChaleurIcon = ACTION_VISUALS.chaleur.icon;
const SaillieIcon = ACTION_VISUALS.saillieIA.icon;

function formatDateCompacte(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

// ── Composant recherche vache ──────────────────────────────────────────────
function VacheSearch({
  vaches, selectedId, onSelect, placeholder,
}: {
  vaches: VacheRepro[];
  selectedId: string;
  onSelect: (id: string) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const selected = vaches.find((v) => v.id === selectedId);

  const filtered = vaches.filter((v) => {
    const q = query.toLowerCase();
    return v.nutrav.toLowerCase().includes(q) || (v.nobovi ?? "").toLowerCase().includes(q);
  });

  if (selected) {
    return (
      <div className="flex items-center gap-2 p-3 bg-green-50 rounded-xl border border-green-200">
        <span className="font-mono text-xs bg-green-700 text-white px-2 py-0.5 rounded">{selected.nutrav}</span>
        <span className="font-semibold text-sm text-gray-800 flex-1">{selected.nobovi ?? "Sans nom"}</span>
        <button type="button" onClick={() => onSelect("")} className="text-gray-400 hover:text-red-500 text-xl leading-none">×</button>
      </div>
    );
  }

  return (
    <div>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder ?? "Tapez le numéro ou le nom…"}
        autoFocus
        className="w-full border border-gray-200 rounded-xl p-3 text-sm"
      />
      <div className="mt-1 max-h-52 overflow-y-auto rounded-xl border border-gray-100 bg-white divide-y divide-gray-50">
        {(query.length > 0 ? filtered : vaches).slice(0, 20).map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => { onSelect(v.id); setQuery(""); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-green-50 text-left"
          >
            <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded w-12 text-center">{v.nutrav}</span>
            <span className="text-sm text-gray-700">{v.nobovi ?? "Sans nom"}</span>
          </button>
        ))}
        {query.length > 0 && filtered.length === 0 && (
          <div className="text-center text-gray-400 py-3 text-sm">Aucune vache trouvée</div>
        )}
      </div>
    </div>
  );
}

function VachesSelectionnees({
  vaches, ids, onChange,
}: {
  vaches: VacheRepro[];
  ids: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <div className="rounded-xl border border-green-200 bg-green-50 p-3 space-y-2">
      <p className="text-xs font-semibold text-green-800">
        {ids.length} vache{ids.length > 1 ? "s" : ""} sélectionnée{ids.length > 1 ? "s" : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => {
          const vache = vaches.find((item) => item.id === id);
          return (
            <span key={id} className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-green-200 px-2 py-1 text-xs text-gray-700">
              <span className="font-mono font-semibold">{vache?.nutrav ?? "…"}</span>
              {vache?.nobovi && <span>{vache.nobovi}</span>}
              <button
                type="button"
                aria-label="Retirer cette vache"
                onClick={() => onChange(ids.filter((animalId) => animalId !== id))}
                className="ml-0.5 text-gray-400 hover:text-red-600 text-base leading-none"
              >
                ×
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ── Helpers dates JJ/MM/AA ────────────────────────────────────────────────
function parseShortDate(val: string): string {
  // Accepte JJ/MM/AA ou JJ/MM/AAAA → YYYY-MM-DD
  const clean = val.replace(/[^0-9/]/g, "");
  const parts = clean.split("/");
  if (parts.length !== 3) return "";
  const [d, m, y] = parts;
  if (!d || !m || !y) return "";
  const year = y.length === 2 ? (parseInt(y) >= 50 ? "19" : "20") + y : y;
  if (d.length !== 2 || m.length !== 2 || year.length !== 4) return "";
  return `${year}-${m}-${d}`;
}

function toShortDate(iso: string): string {
  // YYYY-MM-DD → JJ/MM/AA
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d}/${m}/${y.slice(2)}`;
}

function DateInput({ value, onChange, required, placeholder, className }: {
  value: string; // ISO YYYY-MM-DD
  onChange: (iso: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [raw, setRaw] = useState(toShortDate(value));
  // Track the last ISO value we pushed upward so the effect can tell apart
  // an external change (form opening) from a re-render caused by our own onChange.
  const ownValueRef = useRef(value);

  useEffect(() => {
    if (value !== ownValueRef.current) {
      ownValueRef.current = value;
      setRaw(toShortDate(value));
    }
  }, [value]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    let v = e.target.value.replace(/[^0-9/]/g, "");
    // Auto-insert slashes after DD and MM
    if (v.length === 2 && !v.includes("/") && raw.length === 1) v = v + "/";
    if (v.length === 5 && v.split("/").length === 2 && raw.length === 4) v = v + "/";
    setRaw(v);
    const iso = parseShortDate(v);
    if (iso) {
      ownValueRef.current = iso;
      onChange(iso);
    } else if (v === "") {
      ownValueRef.current = "";
      onChange("");
    }
    // For partial input, don't call onChange — keep old parent value to avoid effect reset
  }

  const isValid = raw === "" || !!parseShortDate(raw);

  return (
    <input
      type="text"
      inputMode="numeric"
      value={raw}
      onChange={handleChange}
      required={required}
      placeholder={placeholder ?? "JJ/MM/AA"}
      maxLength={8}
      className={`${className ?? ""} ${!isValid ? "border-red-400" : ""}`}
    />
  );
}

// ── Autocomplete taureau (saisie libre + création auto) ───────────────────
function TaureauSearch({
  taureaux, selectedId, onSelect, onClear,
}: {
  taureaux: Taureau[];
  selectedId: string;
  onSelect: (id: string | null, nom: string) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const selected = taureaux.find((t) => t.id === selectedId);

  const filtered = query.length > 0
    ? taureaux.filter((t) =>
        (t.nopere ?? t.nupere).toLowerCase().includes(query.toLowerCase()) ||
        t.nupere.toLowerCase().includes(query.toLowerCase())
      )
    : taureaux;

  if (selected) {
    return (
      <div className="flex items-center gap-2 p-3 bg-green-50 rounded-xl border border-green-200">
        <span className="text-2xl">🐂</span>
        <span className="font-semibold text-sm text-gray-800 flex-1">{selected.nopere ?? selected.nupere}</span>
        <button type="button" onClick={() => { onClear(); setQuery(""); }} className="text-gray-400 hover:text-red-500 text-xl leading-none">×</button>
      </div>
    );
  }

  return (
    <div>
      <input
        type="text"
        value={query}
        onChange={(e) => { setQuery(e.target.value); onClear(); }}
        placeholder="Nom du taureau…"
        className="w-full border border-gray-200 rounded-xl p-3 text-sm"
      />
      {query.length > 0 && (
        <div className="mt-1 rounded-xl border border-gray-100 bg-white divide-y divide-gray-50 max-h-48 overflow-y-auto">
          {filtered.map((t) => (
            <button key={t.id} type="button"
              onClick={() => { onSelect(t.id, t.nopere ?? t.nupere); setQuery(""); }}
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-green-50 text-left">
              <span className="text-lg">🐂</span>
              <span className="text-sm text-gray-700">{t.nopere ?? t.nupere}</span>
              <span className="text-xs text-gray-400 font-mono ml-auto">{t.nupere}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <button type="button"
              onClick={() => { onSelect(null, query); setQuery(""); }}
              className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-yellow-50 text-left text-sm text-yellow-700 font-medium">
              <span>➕</span> Créer « {query} »
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Contenu principal ──────────────────────────────────────────────────────
function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

function ReproductionContent() {
  const { closeToOrigin, completeToOrigin } = useOriginNavigation();
  const [vaches, setVaches] = useState<VacheRepro[]>([]);
  const [postCalvingRestDays, setPostCalvingRestDays] = useState(60);
  const [taureaux, setTaureaux] = useState<Taureau[]>([]);
  const [loading, setLoading] = useState(true);
  const [reproLoadFailed, setReproLoadFailed] = useState(false);
  const searchParams = useSearchParams();
  const initialFiltre = searchParams.get("filtre");
  const [filterEtat, setFilterEtat] = useState<FilterEtat>(
    initialFiltre && Object.hasOwn(filterLabels, initialFiltre) ? initialFiltre as FilterEtat : "A_FAIRE"
  );
  const [herdQuery, setHerdQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmVideId, setConfirmVideId] = useState<string | null>(null);
  const [confirmDeleteSaillieId, setConfirmDeleteSaillieId] = useState<string | null>(null);
  const [menuVacheId, setMenuVacheId] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<string[]>([]);

  // ── Saillie form state ──
  const [showSaillieForm, setShowSaillieForm] = useState(false);
  const [saillieAnimalId, setSaillieAnimalId] = useState("");
  const [saillieAnimalIds, setSaillieAnimalIds] = useState<string[]>([]);
  const [saillieDate, setSaillieDate] = useState("");
  const [saillieType, setSaillieType] = useState<"NATURELLE" | "IA">("NATURELLE");
  const [saillieTaureauId, setSaillieTaureauId] = useState("");
  const [saillieTaureauNom, setSaillieTaureauNom] = useState("");
  const [iaSelectedId, setIaSelectedId] = useState("");
  const [iaNupere, setIaNupere] = useState("");
  const [iaNopere, setIaNopere] = useState("");
  const [iaTraper, setIaTraper] = useState("");
  const [saillieError, setSaillieError] = useState<string | null>(null);

  // ── Chaleur form state ──
  const [showChaleurForm, setShowChaleurForm] = useState(false);
  const [chaleurAnimalId, setChaleurAnimalId] = useState("");
  const [chaleurAnimalIds, setChaleurAnimalIds] = useState<string[]>([]);
  const [chaleurDate, setChaleurDate] = useState("");
  const [chaleurTime, setChaleurTime] = useState("");
  const [chaleurNotes, setChaleurNotes] = useState("");

  // ── Séance d’échographies ──
  const [echoSessionCows, setEchoSessionCows] = useState<EchoSessionCow[]>([]);

  // ── Groupage form state ──
  const [showGroupageForm, setShowGroupageForm] = useState(false);
  const [groupageIds, setGroupageIds] = useState<string[]>([]);
  const [groupageDate, setGroupageDate] = useState("");
  const [groupageType, setGroupageType] = useState<"NATURELLE" | "IA">("NATURELLE");
  const [groupageTaureauId, setGroupageTaureauId] = useState("");
  const [groupageQuery, setGroupageQuery] = useState("");
  const [groupageError, setGroupageError] = useState<string | null>(null);

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    function closeRowMenu(event: MouseEvent) {
      const target = event.target as Element;
      if (!target.closest("[data-repro-menu]")) setMenuVacheId(null);
    }

    document.addEventListener("mousedown", closeRowMenu);
    return () => document.removeEventListener("mousedown", closeRowMenu);
  }, []);

  const actionRapideTraitee = useRef(false);
  useEffect(() => {
    if (actionRapideTraitee.current) return;
    const action = searchParams.get("action");
    const ids = (searchParams.get("animaux") ?? "").split(",").map((id) => id.trim()).filter(Boolean);
    if (ids.length === 0 || (action !== "chaleur" && action !== "saillie")) return;

    actionRapideTraitee.current = true;
    if (action === "chaleur") {
      setChaleurAnimalIds(ids);
      setChaleurAnimalId("");
      setChaleurDate(localDateValue());
      setChaleurTime(new Date().toTimeString().slice(0, 5));
      setChaleurNotes("");
      setShowChaleurForm(true);
    } else {
      setSaillieAnimalIds(ids);
      setSaillieAnimalId("");
      setSaillieDate(localDateValue());
      setSaillieType(searchParams.get("type") === "IA" ? "IA" : "NATURELLE");
      setSaillieTaureauId("");
      setSaillieTaureauNom("");
      setIaSelectedId("");
      setIaNupere("");
      setIaNopere("");
      setIaTraper("");
      setSaillieError(null);
      setShowSaillieForm(true);
    }
  }, [searchParams]);

  const brouillonVocalTraite = useRef(false);
  useEffect(() => {
    if (brouillonVocalTraite.current || loading || searchParams.get("brouillonVocal") !== "1") return;
    const brut = sessionStorage.getItem(VOICE_REPRODUCTION_STORAGE_KEY);
    if (!brut) return;

    try {
      const draft = JSON.parse(brut) as VoiceReproductionDraft;
      const animalIds = vaches
        .filter((vache) => draft.target.nutravs.includes(vache.nutrav))
        .map((vache) => vache.id);
      if (animalIds.length === 0) return;
      const taureauReconnu = draft.taureau
        ? taureaux.find((taureau) => taureau.id === draft.taureau?.id)
          ?? taureaux.find((taureau) => normalizeSearch(taureau.nopere ?? taureau.nupere) === normalizeSearch(draft.taureau?.nom ?? ""))
        : null;
      const taureauId = taureauReconnu?.id ?? draft.taureau?.id ?? "";
      const typeReconnu = draft.type === "IA" || taureauReconnu?.present === false || draft.taureau?.present === false
        ? "IA"
        : "NATURELLE";

      brouillonVocalTraite.current = true;
      sessionStorage.removeItem(VOICE_REPRODUCTION_STORAGE_KEY);
      setSaillieAnimalIds(animalIds);
      setSaillieAnimalId("");
      setSaillieDate(draft.date || new Date().toISOString().split("T")[0]);
      setSaillieType(typeReconnu);
      setSaillieTaureauId(typeReconnu === "NATURELLE" ? taureauId : "");
      setSaillieTaureauNom("");
      setIaSelectedId(typeReconnu === "IA" ? taureauId : "");
      setIaNupere("");
      setIaNopere("");
      setIaTraper("");
      setSaillieError(null);
      setShowSaillieForm(true);
    } catch {
      sessionStorage.removeItem(VOICE_REPRODUCTION_STORAGE_KEY);
    }
  }, [loading, searchParams, taureaux, vaches]);

  async function fetchData(quiet=false) {
    if(!quiet)setLoading(true);
    try {
      const [repro, taureauData] = await Promise.all([
        fetch("/api/reproduction", { cache: "no-store" }).then((r) => {
          if (!r.ok) throw new Error("Chargement de la reproduction");
          return r.json();
        }),
        fetch("/api/taureaux", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (!Array.isArray(repro.vaches)) throw new Error("Réponse de reproduction invalide");
      setVaches(repro.vaches);
      setReproLoadFailed(false);
      setPostCalvingRestDays(repro.postCalvingRestDays ?? 60);
      setTaureaux(taureauData.taureaux ?? []);
    } catch {
      setReproLoadFailed(true);
      setMessage("Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }

  const today = localDateValue();

  function openSaillieForm(vache?: VacheRepro) {
    setSaillieAnimalId(vache?.id ?? "");
    setSaillieAnimalIds([]);
    setSaillieDate(today);
    setSaillieType("NATURELLE");
    setSaillieTaureauId("");
    setSaillieTaureauNom("");
    setIaSelectedId(""); setIaNupere(""); setIaNopere(""); setIaTraper("");
    setSaillieError(null);
    setShowSaillieForm(true);
  }

  function openChaleurForm(vache?: VacheRepro) {
    setChaleurAnimalId(vache?.id ?? "");
    setChaleurAnimalIds([]);
    setChaleurDate(today);
    setChaleurTime(new Date().toTimeString().slice(0, 5));
    setChaleurNotes("");
    setShowChaleurForm(true);
  }

  function closeSaillieForm() {
    setShowSaillieForm(false);
    closeToOrigin();
  }

  function closeChaleurForm() {
    setShowChaleurForm(false);
    closeToOrigin();
  }

  function openEchoForm(vache: VacheRepro) {
    setEchoSessionCows([vache]);
  }

  function openGroupageForm() {
    setGroupageIds([]);
    setGroupageDate(today);
    setGroupageType("NATURELLE");
    setGroupageTaureauId("");
    setGroupageQuery("");
    setGroupageError(null);
    setShowGroupageForm(true);
  }

  // ── Computed ──
  const now = new Date();
  const vachesAvecEtat = vaches.map((v) => {
    const etat = effectiveManualReproduction(v.reproductionEtatManuel, v.reproductionEtatModifieAt ? new Date(v.reproductionEtatModifieAt) : null, v.dernierVelage ? new Date(v.dernierVelage) : null) ?? getEtatGestation(
      v.derniereSaillie ? new Date(v.derniereSaillie) : null,
      v.gestationEtat,
      v.dateVelagePrevue ? new Date(v.dateVelagePrevue) : null,
      v.dernierVelage ? new Date(v.dernierVelage) : null,
      false,
      postCalvingRestDays
    ) as EtatGestation;
    const joursTerme = v.dateVelagePrevue ? differenceInCalendarDays(new Date(v.dateVelagePrevue), now) : null;
    const joursChaleur = v.derniereChaleur ? differenceInCalendarDays(now, new Date(v.derniereChaleur)) : null;
    const priorite = reproPriority({ ...v, etat }, joursTerme, joursChaleur);
    return {
      ...v, etat, joursTerme, joursChaleur, priorite,
      actionRepro: v.aEchographier ? "ECHO" as const : priorite === "CHALEUR" ? priorite : null,
    };
  });

  const saillieFollowUp = buildSaillieFollowUp(vachesAvecEtat, now, postCalvingRestDays);
  const overdueIds = new Set(saillieFollowUp.late.map(({ animal }) => animal.id));
  const counts: Record<FilterEtat, number> = {
    A_FAIRE: 0, PRIORITES: 0, TOUS: vachesAvecEtat.length, GRIS: 0, JAUNE: 0, VERT: 0, ROUGE: 0, ROSE: 0, REPOS: 0,
  };
  vachesAvecEtat.forEach((v) => {
    if (v.etat !== "JAUNE") counts[v.etat]++;
    if (v.aEchographier) counts.JAUNE++;
    if (v.priorite) counts.PRIORITES++;
    if (v.actionRepro || overdueIds.has(v.id)) counts.A_FAIRE++;
  });

  const normalizedQuery = normalizeSearch(herdQuery);
  const filtered = vachesAvecEtat.filter((v) => {
    if (normalizedQuery) {
      return normalizeSearch(`${v.nutrav} ${v.nobovi ?? ""}`).includes(normalizedQuery);
    }
    if (filterEtat === "A_FAIRE") return v.actionRepro !== null;
    if (filterEtat === "PRIORITES") return v.priorite !== null;
    if (filterEtat === "JAUNE") return v.aEchographier;
    return filterEtat === "TOUS" || v.etat === filterEtat;
  }).sort((left, right) => {
    if (normalizedQuery) return Number(right.nutrav === normalizedQuery) - Number(left.nutrav === normalizedQuery);
    if (filterEtat === "PRIORITES" && left.priorite && right.priorite) {
      const group = priorityOrder.indexOf(left.priorite) - priorityOrder.indexOf(right.priorite);
      if (group !== 0) return group;
    }
    if (filterEtat === "A_FAIRE") {
      const group = Number(right.actionRepro === "ECHO") - Number(left.actionRepro === "ECHO");
      if (group !== 0) return group;
      if (left.actionRepro === "CHALEUR") {
        return (left.joursChaleur ?? 0) - (right.joursChaleur ?? 0);
      }
    }
    if (filterEtat === "JAUNE"
      || (filterEtat === "A_FAIRE" && left.actionRepro === "ECHO")
      || (filterEtat === "PRIORITES" && left.priorite === "ECHO")) {
      const group = (left.echoSortGroup ?? 99) - (right.echoSortGroup ?? 99);
      if (group !== 0) return group;
      const leftDate = left.echoDueDate ? new Date(left.echoDueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const rightDate = right.echoDueDate ? new Date(right.echoDueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return leftDate - rightDate;
    }
    if (filterEtat === "ROSE" || (filterEtat === "PRIORITES" && left.priorite !== "CHALEUR")) {
      return (left.joursTerme ?? Infinity) - (right.joursTerme ?? Infinity);
    }
    return 0;
  });
  const groupedPriorities = filterEtat === "PRIORITES" && !normalizedQuery;
  const echoSelection = filterEtat === "JAUNE" && !normalizedQuery;
  const actionView = filterEtat === "A_FAIRE" && !normalizedQuery;
  const listLabel = normalizedQuery ? "Résultats de recherche"
    : filterEtat === "ROUGE" ? "À revoir · femelles vides" : filterLabels[filterEtat];

  function changeFilter(filter: FilterEtat) {
    setFilterEtat(filter);
    setHerdQuery("");
    setSelectionMode(false);
    setSelectedAnimalIds([]);
    setMenuVacheId(null);
  }

  const farmBulls = taureaux.filter((t) => t.present);
  const iaBulls = taureaux.filter((t) => !t.present);
  const iaSelectedBull = taureaux.find((taureau) => taureau.id === iaSelectedId);
  const iaBullsAffiches = iaSelectedBull && !iaBulls.some((taureau) => taureau.id === iaSelectedBull.id)
    ? [iaSelectedBull, ...iaBulls]
    : iaBulls;
  // ── Handlers ──
  function toggleSelection(animalId: string) {
    setSelectedAnimalIds((ids) => ids.includes(animalId) ? ids.filter((id) => id !== animalId) : [...ids, animalId]);
  }

  async function passerSelectionAEcho() {
    if (selectedAnimalIds.length === 0) return;
    if (!window.confirm(`Ajouter ${selectedAnimalIds.length} animal(aux) à la liste « À échographier » ?`)) return;
    setSaving(true);
    try {
      const selected = vaches.filter((vache) => selectedAnimalIds.includes(vache.id));
      const responses = await Promise.all(selected.map((vache) => fetch(`/api/animaux/${vache.nutrav}/echo-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })));
      if (responses.some((response) => !response.ok)) throw new Error("Modification impossible");
      setMessage(`${selectedAnimalIds.length} animal(aux) ajouté(s) à la liste`);
      setSelectedAnimalIds([]);
      setSelectionMode(false);
      await fetchData();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Modification impossible");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaillieSubmit(e: React.FormEvent) {
    e.preventDefault();
    const animalIds = saillieAnimalIds.length > 0 ? saillieAnimalIds : saillieAnimalId ? [saillieAnimalId] : [];
    if (animalIds.length === 0) { setSaillieError("Sélectionnez une vache"); return; }
    if (!saillieDate) { setSaillieError("Choisissez une date"); return; }
    setSaving(true);
    try {
      let taureauId: string | undefined;
      if (saillieType === "NATURELLE") {
        if (saillieTaureauId) {
          taureauId = saillieTaureauId;
        } else if (saillieTaureauNom.trim()) {
          const res = await fetch("/api/taureaux", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nupere: saillieTaureauNom.trim(), nopere: saillieTaureauNom.trim(), present: true }),
          });
          if (res.status === 409) {
            taureauId = taureaux.find((t) => t.nupere === saillieTaureauNom.trim() || (t.nopere ?? "") === saillieTaureauNom.trim())?.id;
          } else if (res.ok) {
            taureauId = (await res.json()).id;
          }
        }
      } else {
        if (iaSelectedId) {
          taureauId = iaSelectedId;
        } else if (iaNupere.trim()) {
          const res = await fetch("/api/taureaux", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nupere: iaNupere.trim(), nopere: iaNopere.trim() || null, traper: iaTraper.trim() || null, present: false }),
          });
          if (res.status === 409) {
            taureauId = taureaux.find((t) => t.nupere === iaNupere.trim())?.id;
          } else if (res.ok) {
            taureauId = (await res.json()).id;
          }
        }
      }
      const res = await fetch("/api/saillies", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animalIds, date: saillieDate, type: saillieType, taureauId }),
      });
      if (!res.ok) {
        setSaillieError((await res.json().catch(() => ({}))).error ?? "Erreur serveur");
        return;
      }
      const confirmationMessage = animalIds.length > 1
        ? `✓ Saillie enregistrée pour ${animalIds.length} vaches !`
        : "✓ Saillie enregistrée !";
      setShowSaillieForm(false);
      if (completeToOrigin(confirmationMessage)) return;
      setMessage(confirmationMessage);
      setFilterEtat("TOUS");
      await fetchData();
    } catch (err) {
      setSaillieError("Erreur réseau : " + String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleChaleurSubmit(e: React.FormEvent) {
    e.preventDefault();
    const animalIds = chaleurAnimalIds.length > 0 ? chaleurAnimalIds : chaleurAnimalId ? [chaleurAnimalId] : [];
    if (animalIds.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/chaleurs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animalIds,
          date: chaleurDate,
          observedAt: new Date(`${chaleurDate}T${chaleurTime}`).toISOString(),
          notes: chaleurNotes.trim() || null,
        }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) throw new Error();
      const baseMessage = animalIds.length > 1 ? `✓ Chaleur enregistrée pour ${animalIds.length} vaches !` : "✓ Chaleur enregistrée !";
      const confirmationMessage = result?.duplicateWarning
        ? `${baseMessage} Attention : une chaleur existait déjà à cette date.`
        : baseMessage;
      setShowChaleurForm(false);
      if (completeToOrigin(confirmationMessage)) return;
      setMessage(confirmationMessage);
      await fetchData();
    } catch {
      setMessage("Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  }

  async function marquerVide(vache: VacheRepro) {
    if (!vache.saillieId) return;
    setSaving(true);
    try {
      await fetch("/api/echographies", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saillieId: vache.saillieId, date: today, resultat: "VIDE" }),
      });
      setMessage(`${vache.nutrav} marquée vide`);
      setConfirmVideId(null);
      await fetchData();
    } catch {
      setMessage("Erreur");
    } finally {
      setSaving(false);
    }
  }

  async function deleteSaillie(vache: VacheRepro) {
    if (!vache.saillieId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/saillies/${vache.saillieId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMessage(`Erreur : ${data.error ?? "impossible de supprimer"}`);
        return;
      }
      setMessage(`✓ Saillie de ${vache.nutrav} supprimée`);
      setConfirmDeleteSaillieId(null);
      await fetchData();
    } catch {
      setMessage("Erreur réseau");
    } finally {
      setSaving(false);
    }
  }

  async function handleGroupageSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (groupageIds.length === 0) { setGroupageError("Sélectionnez au moins une vache"); return; }
    if (!groupageDate) { setGroupageError("Choisissez une date"); return; }
    setSaving(true);
    setGroupageError(null);
    try {
      const taureauId = groupageTaureauId || undefined;
      const results = await Promise.allSettled(
        groupageIds.map((id) =>
          fetch("/api/saillies", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ animalId: id, date: groupageDate, type: groupageType, taureauId }),
          })
        )
      );
      const ok = results.filter((r) => r.status === "fulfilled").length;
      const ko = results.length - ok;
      setMessage(`✓ Groupage : ${ok} saillie${ok > 1 ? "s" : ""} enregistrée${ok > 1 ? "s" : ""}${ko > 0 ? ` (${ko} échec)` : ""}`);
      setShowGroupageForm(false);
      setFilterEtat("TOUS");
      await fetchData();
    } catch {
      setGroupageError("Erreur réseau");
    } finally {
      setSaving(false);
    }
  }

  const groupageFiltered = vaches.filter((v) => {
    const q = groupageQuery.toLowerCase();
    return v.nutrav.toLowerCase().includes(q) || (v.nobovi ?? "").toLowerCase().includes(q);
  });

  // ── RENDER ──────────────────────────────────────────────────────────────
  return (
    <div className="p-4 space-y-4 max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto">
      <div className="print:hidden"><TroupeauTabs /></div>

      <header className="space-y-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">Reproduction</h1>
          <Link href="/velage" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-emerald-900 hover:underline">
            <CalendarDays size={16} aria-hidden="true" /> Vêlages
          </Link>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl border border-emerald-100 bg-[#e6f3ed] p-1" aria-label="Vues de reproduction">
          {([
            ["A_FAIRE", "À faire"],
            ["ROUGE", "À revoir"],
            ["TOUS", "Toutes"],
          ] as const).map(([etat, label]) => {
            const active = !normalizedQuery && (filterEtat === etat || (etat === "TOUS" && ["REPOS", "VERT", "GRIS", "ROSE"].includes(filterEtat)));
            return (
              <button key={etat} type="button" aria-pressed={active} onClick={() => changeFilter(etat)}
                className={`min-h-11 flex-1 whitespace-nowrap rounded-lg px-2 text-sm font-bold transition ${active
                  ? "bg-[#004b41] text-white"
                  : "text-emerald-950 hover:bg-white"}`}>
                {label} <span className="ml-0.5 tabular-nums">{loading ? "…" : counts[etat]}</span>
              </button>
            );
          })}
        </div>
      </header>

      <h1 className="mb-1 hidden text-xl font-bold print:block">Reproduction · {listLabel}</h1>

      {message && (
        <div role="status" className="flex items-center justify-between rounded-xl border border-green-200 print:hidden bg-green-50 px-4 py-2 text-sm text-green-800">
          {message}
          <button type="button" aria-label="Fermer le message" onClick={() => setMessage(null)} className="ml-2 min-h-11 min-w-11 text-lg font-bold">×</button>
        </div>
      )}

      <section aria-label="Recherche et filtres" className="space-y-2 print:hidden">
        <div className="relative">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
          <input type="search" aria-label="Rechercher une femelle par numéro ou nom" placeholder="Numéro ou nom dans tout le troupeau"
            value={herdQuery} onChange={(event) => {
              setHerdQuery(event.target.value);
              setSelectedAnimalIds([]);
              setMenuVacheId(null);
            }}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-500" />
        </div>
        {!normalizedQuery && ["TOUS", "REPOS", "VERT", "GRIS", "ROSE"].includes(filterEtat) && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Autres statuts">
            {(["REPOS", "VERT", "GRIS", "ROSE"] as const).map((etat) => {
              const active = filterEtat === etat && !normalizedQuery;
              return (
                <button key={etat} type="button" aria-pressed={active} onClick={() => changeFilter(etat)}
                  className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${active
                    ? "border-emerald-700 bg-emerald-50 text-emerald-950"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
                  {filterLabels[etat]} <span className="tabular-nums">{loading ? "…" : counts[etat]}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {actionView && (
        <section aria-labelledby="saillies-en-retard" className="overflow-hidden rounded-2xl border border-slate-200 bg-white print:hidden">
          <div className="flex items-center justify-between gap-3 bg-[#e6f3ed] px-4 py-3">
            <h2 id="saillies-en-retard" className="text-lg font-extrabold text-emerald-950">Saillies en retard</h2>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-bold tabular-nums text-emerald-950">
              {loading ? "…" : reproLoadFailed ? "–" : saillieFollowUp.late.length}
            </span>
          </div>
          {loading && <p className="px-4 py-3 text-sm text-slate-600">Chargement du suivi des saillies…</p>}
          {reproLoadFailed && !loading && <p role="alert" className="px-4 py-3 text-sm text-slate-700">Impossible de charger le suivi des saillies.</p>}
          {!loading && !reproLoadFailed && (
            <>
              <p className="px-4 py-2 text-sm text-slate-600">
                {saillieFollowUp.objective !== null
                  ? `Sans saillie ni IA enregistrée après le vêlage, au-delà du délai réglé de ${saillieFollowUp.objective} jours.`
                  : "Le délai après vêlage n’est pas renseigné."}
              </p>
              {saillieFollowUp.late.length ? (
                <ul className="divide-y divide-slate-100 border-y border-slate-100">
                  {saillieFollowUp.late.map(({ animal, daysLate, calved }) => (
                    <li key={animal.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 px-4 py-2 text-sm">
                      <Link href={`/troupeau/${animal.nutrav}`} className="font-extrabold text-emerald-900 underline decoration-emerald-300 underline-offset-2">{animal.nutrav}</Link>
                      <span className="text-slate-600"><span className="block text-xs">Dernier vêlage</span><ReproEventDate date={calved} now={now} /></span>
                      <span className="whitespace-nowrap rounded-lg bg-amber-100 px-2 py-1 font-bold tabular-nums text-amber-950">+{daysLate} j</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-4 pb-3 text-sm font-semibold text-slate-700">Aucun retard repéré d’après les saisies.</p>}
              {saillieFollowUp.review.length > 0 && (
                <details className="border-t border-slate-100 px-4 py-2.5 text-sm">
                  <summary className="cursor-pointer font-bold text-slate-800">À vérifier ({saillieFollowUp.review.length})</summary>
                  <ul className="mt-2 space-y-2 text-slate-600">
                    {saillieFollowUp.review.map(({ animal, reason }) => (
                      <li key={animal.id}><Link href={`/troupeau/${animal.nutrav}`} className="mr-2 font-bold text-emerald-900 underline">{animal.nutrav}</Link>{reason}</li>
                    ))}
                  </ul>
                </details>
              )}
              {saillieFollowUp.heifers.length > 0 && (
                <details className="border-t border-slate-100 px-4 py-2.5 text-sm">
                  <summary className="cursor-pointer font-bold text-slate-800">Génisses sans saillie enregistrée ({saillieFollowUp.heifers.length})</summary>
                  <p className="mt-2 text-slate-600">À regarder selon leur lot, sans appliquer le délai après vêlage.</p>
                  <ul className="mt-2 flex flex-wrap gap-3">
                    {saillieFollowUp.heifers.map((animal) => (
                      <li key={animal.id}><Link href={`/troupeau/${animal.nutrav}`} className="font-bold text-emerald-900 underline">{animal.nutrav}</Link></li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </section>
      )}

      {/* Sélection multiple */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 print:hidden">
        <button type="button" disabled={loading || filtered.length === 0} onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-emerald-900 hover:underline disabled:opacity-40">
          <Printer size={16} aria-hidden="true" /> Imprimer la liste
        </button>
        {actionView && counts.JAUNE > 0 && (
          <button type="button" onClick={() => changeFilter("JAUNE")}
            className="min-h-10 text-sm font-semibold text-emerald-900 hover:underline">
            Liste des échos ({counts.JAUNE})
          </button>
        )}
        {echoSelection && counts.JAUNE > 0 && (
          <button type="button"
            onClick={() => setEchoSessionCows(vachesAvecEtat.filter((vache) => vache.aEchographier))}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-emerald-900 hover:underline">
            <ScanLine size={16} aria-hidden="true" /> Saisir les échographies ({counts.JAUNE})
          </button>
        )}
        {(!actionView || selectionMode) && (
          <button
            type="button"
            onClick={() => { setSelectionMode((active) => !active); setSelectedAnimalIds([]); }}
            className={`min-h-10 rounded-xl border px-3 text-sm font-semibold ${selectionMode ? "border-green-600 bg-green-50 text-green-800" : "border-gray-200 bg-white text-gray-700"}`}
          >
            {selectionMode ? "Annuler la sélection" : echoSelection ? "Choisir une partie de la liste" : "Sélectionner plusieurs animaux"}
          </button>
        )}
        {selectionMode && filtered.length > 0 && selectedAnimalIds.length !== filtered.length && (
          <button
            type="button"
            onClick={() => setSelectedAnimalIds(filtered.map((vache) => vache.id))}
            className="min-h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700"
          >
            Tout sélectionner ({filtered.length})
          </button>
        )}
        {selectionMode && selectedAnimalIds.length > 0 && (
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              if (echoSelection) {
                setEchoSessionCows(filtered.filter((vache) => selectedAnimalIds.includes(vache.id)));
              } else {
                void passerSelectionAEcho();
              }
            }}
            className="min-h-10 rounded-xl bg-amber-500 px-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {echoSelection ? `Saisir les échos (${selectedAnimalIds.length})` : `Ajouter à « À écho » (${selectedAnimalIds.length})`}
          </button>
        )}
      </div>

      {/* Liste vaches */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">Chargement…</div>
      ) : (
        <div className="space-y-2">
          <p aria-live="polite" className="sr-only">{filtered.length} femelles affichées</p>
          {filtered.map((vache, index) => {
            const previous = filtered[index - 1];
            const actionGroup = vache.actionRepro === "ECHO" ? echoGroup(vache) : "Chaleurs à surveiller";
            const showActionGroup = (actionView || echoSelection) && (!previous || previous.actionRepro !== vache.actionRepro
              || (vache.actionRepro === "ECHO" && echoGroup(previous) !== actionGroup));
            const showGroup = groupedPriorities && vache.priorite && previous?.priorite !== vache.priorite;
            const joursDepuisChaleur = vache.joursChaleur;
            const joursAvantVelage = vache.joursTerme;
            const retourPossible = vache.priorite === "CHALEUR" && joursDepuisChaleur !== null && joursDepuisChaleur >= 19;
            const carteEtat = reproductionCardStates[vache.etat];
            const gestationDays =
              vache.etat === "VERT" && vache.gestationEtat === "VERT" && vache.derniereSaillie
                ? differenceInDays(now, new Date(vache.derniereSaillie))
                : null;
            const categorie = vache.estGenisse
              ? "Génisse"
              : vache.categorie === "A_ENGRAISSER"
                ? "À engraisser"
                : null;
            const terme = joursAvantVelage === null
              ? null
              : joursAvantVelage >= 0
                ? (joursAvantVelage === 0 ? "Aujourd’hui" : `J-${joursAvantVelage}`)
                : `J+${Math.abs(joursAvantVelage)}`;

            return (
              <Fragment key={vache.id}>
                {showActionGroup && <h2 className="px-1 text-sm font-extrabold text-emerald-950">{actionGroup}</h2>}
                {showGroup && vache.priorite && (
                  <h2 className="px-1 pt-3 text-base font-extrabold text-emerald-950">{priorityLabels[vache.priorite]}</h2>
                )}
                <article className={`break-inside-avoid rounded-xl border border-l-4 border-y-slate-200 border-r-slate-200 bg-white px-3 py-1 print:rounded-none print:border-x-0 print:py-0 ${joursAvantVelage !== null && joursAvantVelage < 0 && vache.etat === "ROSE" ? "border-l-red-600" : carteEtat.border}`}>
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 sm:grid-cols-[minmax(8rem,1fr)_minmax(10rem,1.35fr)_auto]">
                    <div className="flex min-w-0 items-center gap-2">
                      {selectionMode && (
                        <input
                          type="checkbox"
                          checked={selectedAnimalIds.includes(vache.id)}
                          onChange={() => toggleSelection(vache.id)}
                          aria-label={`Sélectionner ${vache.nutrav}`}
                          className="h-6 w-6 shrink-0 accent-green-700 print:hidden"
                        />
                      )}
                      <Link href={`/troupeau/${vache.nutrav}?onglet=reproduction`}
                        className="flex min-h-10 min-w-0 flex-1 items-baseline gap-2 py-1 font-bold text-emerald-950 hover:underline">
                        <span className="shrink-0 rounded-lg bg-emerald-50 px-1.5 py-0.5 font-mono text-xl tabular-nums">{vache.nutrav}</span>
                        {vache.nobovi && <span className="truncate text-sm">{vache.nobovi}</span>}
                      </Link>
                    </div>
                    <div className="col-start-1 row-start-2 min-w-0 pb-1 text-sm sm:col-start-2 sm:row-start-1 sm:py-1">
                      {vache.aEchographier ? (
                        <>
                          {vache.echoDueDate ? (
                            <time className="font-extrabold tabular-nums text-emerald-950" dateTime={vache.echoDueDate}>
                              {formatDateCompacte(new Date(vache.echoDueDate))}
                            </time>
                          ) : <span className="font-bold text-slate-800">À planifier</span>}
                          <p className="text-xs font-medium text-slate-600">{vache.echoCountdown ?? "Échographie à prévoir"}</p>
                        </>
                      ) : vache.dateVelagePrevue && (vache.etat === "VERT" || vache.etat === "ROSE") ? (
                        <p className={`font-bold tabular-nums ${joursAvantVelage !== null && joursAvantVelage < 0 ? "text-red-800" : "text-emerald-950"}`}>
                          {joursAvantVelage !== null && joursAvantVelage < 0 ? "Terme dépassé" : "Terme prévu"} · {formatDateCompacte(new Date(vache.dateVelagePrevue))} · {terme}
                        </p>
                      ) : vache.priorite === "CHALEUR" && vache.derniereChaleur ? (
                        <p>{retourPossible ? "Retour à surveiller" : "Chaleur observée"} · <ReproEventDate date={vache.derniereChaleur} now={now} /></p>
                      ) : vache.etat === "REPOS" && vache.dernierVelage ? (
                        <p>Dernier vêlage · <ReproEventDate date={vache.dernierVelage} now={now} /></p>
                      ) : vache.etat === "ROUGE" && vache.reproductionEtatModifieAt ? (
                        <p>Statut modifié · <ReproEventDate date={vache.reproductionEtatModifieAt} now={now} /></p>
                      ) : vache.derniereSaillie ? (
                        <p>{vache.saillieType === "IA" ? "IA" : "Saillie"} · <ReproEventDate date={vache.derniereSaillie} now={now} /></p>
                      ) : vache.derniereChaleur ? (
                        <p>Dernière chaleur · <ReproEventDate date={vache.derniereChaleur} now={now} /></p>
                      ) : vache.dernierVelage && vache.etat !== "ROUGE" && (
                        <p>Dernier vêlage · <ReproEventDate date={vache.dernierVelage} now={now} /></p>
                      )}
                      {vache.etat === "ROUGE" && vache.dernierVelage && !vache.aEchographier && (
                        <p>Dernier vêlage · <ReproEventDate date={vache.dernierVelage} now={now} /></p>
                      )}
                      {(!vache.aEchographier || (!actionView && !echoSelection)) && (
                        vache.etat === "VERT" ? (
                          <ReproductionListBadge etat="VERT" fallbackLabel={carteEtat.label} gestationDays={gestationDays} className="max-w-36 text-xs" />
                        ) : (
                          <span className={`text-xs font-bold ${carteEtat.text}`}>{carteEtat.label}</span>
                        )
                      )}
                      {!actionView && !echoSelection && (categorie || vache.taureauNom) && (
                        <p className="text-xs text-slate-600">{[categorie, vache.taureauNom].filter(Boolean).join(" · ")}</p>
                      )}
                      {vache.derniereSaillie && new Date(vache.derniereSaillie) > now && (
                        <p className="text-sm font-semibold text-red-700">Saillie datée dans le futur</p>
                      )}
                    </div>

                    <div className="col-start-2 row-span-2 row-start-1 flex items-center justify-end gap-1 print:hidden sm:col-start-3 sm:row-span-1">
                      <ReproductionStatusEditor
                        animalIds={[vache.id]}
                        currentStatus={vache.etat as EtatGestationPartage}
                        previousStatus={vache.reproductionEtatPrecedent as EtatGestationPartage | null}
                        onChanged={() => fetchData()}
                      />
                      {!selectionMode && (
                        <div className="flex items-center gap-2">
                          {!actionView && !echoSelection && vache.etat === "ROSE" && vache.dateVelagePrevue && (
                            <Link href={`/velage?nouveau=1&mere=${encodeURIComponent(vache.nutrav)}`}
                              className="inline-flex min-h-11 items-center rounded-xl bg-[#f0f995] px-3 text-sm font-bold text-emerald-950 hover:bg-lime-200">
                              Saisir le vêlage
                            </Link>
                          )}
                          {vache.aEchographier && (
                            <button type="button" onClick={() => openEchoForm(vache)}
                              className="min-h-11 rounded-xl bg-amber-100 px-3 text-sm font-bold text-amber-950 hover:bg-amber-200">
                              Saisir l’écho
                            </button>
                          )}
                          {vache.priorite === "CHALEUR" && !vache.aEchographier && (
                            <button type="button" onClick={() => retourPossible ? openChaleurForm(vache) : openSaillieForm(vache)}
                              className="min-h-11 rounded-xl bg-emerald-50 px-3 text-sm font-bold text-emerald-950 hover:bg-emerald-100">
                              {retourPossible ? "Noter une chaleur" : "Saillie / IA"}
                            </button>
                          )}
                        </div>
                      )}

                      <div data-repro-menu className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmVideId(null);
                            setConfirmDeleteSaillieId(null);
                            setMenuVacheId((id) => id === vache.id ? null : vache.id);
                          }}
                          aria-label={`Actions pour ${vache.nutrav}`}
                          aria-expanded={menuVacheId === vache.id}
                          aria-haspopup="menu"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition hover:bg-gray-50 hover:text-gray-800"
                        >
                          <MoreHorizontal size={20} />
                        </button>

                        {menuVacheId === vache.id && (
                          <div
                            role="menu"
                            className="absolute right-0 top-full z-30 mt-1 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setMenuVacheId(null); openChaleurForm(vache); }}
                              className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-pink-700 hover:bg-pink-50"
                            >
                              <ChaleurIcon size={18} />
                              Chaleur
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setMenuVacheId(null); openSaillieForm(vache); }}
                              className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-fuchsia-700 hover:bg-fuchsia-50"
                            >
                              <SaillieIcon size={18} />
                              Saillie / IA
                            </button>
                            {vache.aEchographier && vache.saillieId && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setMenuVacheId(null); openEchoForm(vache); }}
                                className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50"
                              >
                                <CheckCircle size={18} />
                                Échographie
                              </button>
                            )}
                            <Link
                              role="menuitem"
                              href={`/troupeau/${vache.nutrav}`}
                              className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                              <Eye size={18} />
                              Voir la fiche
                            </Link>

                            {vache.saillieId && (
                              <>
                                <div className="my-1 border-t border-gray-100" />
                                {vache.etat !== "ROUGE" && vache.etat !== "REPOS" && (
                                  confirmVideId === vache.id ? (
                                    <div className="rounded-lg bg-blue-50 p-2.5">
                                      <p className="mb-2 text-xs font-medium text-blue-800">Marquer cette vache vide ?</p>
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={() => marquerVide(vache)}
                                          disabled={saving}
                                          className="flex-1 rounded-lg bg-blue-600 px-2 py-1.5 text-xs font-semibold text-white"
                                        >
                                          Confirmer
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmVideId(null)}
                                          className="rounded-lg px-2 py-1.5 text-xs text-gray-600"
                                        >
                                          Annuler
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => setConfirmVideId(vache.id)}
                                      className="flex min-h-10 w-full items-center rounded-lg px-3 py-2 text-left text-sm text-gray-600 hover:bg-gray-50"
                                    >
                                      Marquer vide
                                    </button>
                                  )
                                )}

                                {confirmDeleteSaillieId === vache.id ? (
                                  <div className="rounded-lg bg-red-50 p-2.5">
                                    <p className="mb-2 text-xs font-medium text-red-800">Supprimer la saillie enregistrée ?</p>
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        onClick={() => deleteSaillie(vache)}
                                        disabled={saving}
                                        className="flex-1 rounded-lg bg-red-600 px-2 py-1.5 text-xs font-semibold text-white"
                                      >
                                        Supprimer
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteSaillieId(null)}
                                        className="rounded-lg px-2 py-1.5 text-xs text-gray-600"
                                      >
                                        Annuler
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => setConfirmDeleteSaillieId(vache.id)}
                                    className="flex min-h-10 w-full items-center rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                                  >
                                    Saillie incorrecte
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  {!selectionMode && <CowReproTimeline vache={vache} now={now} />}
                </article>
              </Fragment>
            );
          })}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {normalizedQuery ? "Aucune femelle trouvée." : actionView ? "Pas d’échographie ni de chaleur à suivre." : groupedPriorities ? "Aucune action de reproduction pour le moment." : "Aucune femelle dans cette vue."}
              {groupedPriorities && <button type="button" onClick={() => changeFilter("TOUS")} className="mx-auto mt-2 block min-h-11 font-bold text-emerald-900 underline">Voir toutes les femelles</button>}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3 print:hidden">
        <button type="button" onClick={openGroupageForm}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-semibold hover:bg-emerald-50">
          <Users size={17} aria-hidden="true" /> Saillie groupée
        </button>
        {!echoSelection && !(actionView && counts.JAUNE > 0) && (
          <button type="button" onClick={() => changeFilter("JAUNE")} className="min-h-11 text-sm font-semibold text-emerald-900 hover:underline">
            À échographier
          </button>
        )}
      </div>
      <details className="rounded-2xl border border-slate-200 bg-white px-3 print:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold text-emerald-950 [&::-webkit-details-marker]:hidden"><ChevronDown size={16} aria-hidden="true" /> Registres et outils</summary>
        <div className="space-y-2 pb-3">
        <div className="flex flex-wrap gap-2 text-sm font-semibold text-emerald-950">
          <Link href="/velage" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 hover:bg-emerald-50"><CalendarDays size={16} aria-hidden="true" /> Calendrier de gestation</Link>
          <Link href="/reproduction/registre" className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-3 hover:bg-emerald-50">Registre des saillies et IA</Link>
          <Link href="/taureaux" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 hover:bg-emerald-50"><Settings size={16} aria-hidden="true" /> Taureaux</Link>
          <Link href="/reproduction/impression" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 hover:bg-emerald-50"><Printer size={16} aria-hidden="true" /> Imprimer</Link>
        </div>
        <EchoRecap bulls={taureaux} />
        </div>
      </details>

      {/* ── Modal Chaleur ───────────────────────────────────────────────── */}
      {showChaleurForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white rounded-t-2xl w-full p-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800"><ChaleurIcon size={20} className="text-pink-600" /> Chaleur</h3>
              <button onClick={closeChaleurForm} className="text-gray-400 text-2xl leading-none">×</button>
            </div>
            <form onSubmit={handleChaleurSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Vache{chaleurAnimalIds.length > 1 ? "s" : ""}</label>
                {chaleurAnimalIds.length > 0 ? (
                  <VachesSelectionnees vaches={vaches} ids={chaleurAnimalIds} onChange={setChaleurAnimalIds} />
                ) : (
                  <VacheSearch vaches={vaches} selectedId={chaleurAnimalId} onSelect={setChaleurAnimalId} placeholder="Numéro ou nom de la vache…" />
                )}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date d&apos;observation</label>
                  <DateInput value={chaleurDate} onChange={setChaleurDate} required
                    className="w-full border border-gray-200 rounded-xl p-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="reproduction-chaleur-time" className="block text-sm font-medium text-gray-700 mb-1">Heure</label>
                  <input
                    id="reproduction-chaleur-time"
                    type="time"
                    value={chaleurTime}
                    onChange={(event) => setChaleurTime(event.target.value)}
                    required
                    className="w-full border border-gray-200 rounded-xl p-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes <span className="text-gray-400 font-normal">(optionnel)</span></label>
                <input type="text" value={chaleurNotes} onChange={(e) => setChaleurNotes(e.target.value)}
                  placeholder="ex : chaleur forte, montée, mucus…"
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm" />
              </div>
              <button type="submit" disabled={saving || !chaleurDate || !chaleurTime || (chaleurAnimalIds.length === 0 && !chaleurAnimalId)}
                className="w-full bg-pink-600 text-white py-3 rounded-xl font-semibold disabled:opacity-50">
                {saving ? "Enregistrement…" : chaleurAnimalIds.length > 1 ? `Enregistrer pour ${chaleurAnimalIds.length} vaches` : "Enregistrer la chaleur"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Saillie ───────────────────────────────────────────────── */}
      {showSaillieForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white rounded-t-2xl w-full p-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800"><SaillieIcon size={20} className="text-fuchsia-600" /> Saillie / IA</h3>
              <button onClick={closeSaillieForm} className="text-gray-400 text-2xl leading-none">×</button>
            </div>
            <form onSubmit={handleSaillieSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Vache{saillieAnimalIds.length > 1 ? "s" : ""}</label>
                {saillieAnimalIds.length > 0 ? (
                  <VachesSelectionnees vaches={vaches} ids={saillieAnimalIds} onChange={setSaillieAnimalIds} />
                ) : (
                  <VacheSearch vaches={vaches} selectedId={saillieAnimalId} onSelect={setSaillieAnimalId} placeholder="Numéro ou nom de la vache…" />
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <DateInput value={saillieDate} onChange={setSaillieDate} required
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setSaillieType("NATURELLE")}
                    className={`py-3 rounded-xl text-sm font-semibold border-2 transition-all ${saillieType === "NATURELLE" ? "bg-green-700 text-white border-green-700" : "border-gray-200 text-gray-600"}`}>
                    🐄 Naturelle
                  </button>
                  <button type="button" onClick={() => setSaillieType("IA")}
                    className={`py-3 rounded-xl text-sm font-semibold border-2 transition-all ${saillieType === "IA" ? "bg-blue-600 text-white border-blue-600" : "border-gray-200 text-gray-600"}`}>
                    💉 Insémination
                  </button>
                </div>
              </div>

              {saillieType === "NATURELLE" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Taureau <span className="text-gray-400 font-normal">(optionnel)</span></label>
                  {farmBulls.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {farmBulls.map((taureau) => (
                        <button
                          key={taureau.id}
                          type="button"
                          aria-pressed={saillieTaureauId === taureau.id}
                          onClick={() => {
                            setSaillieTaureauId((id) => id === taureau.id ? "" : taureau.id);
                            setSaillieTaureauNom("");
                          }}
                          className={`flex min-h-20 flex-col items-center justify-center rounded-xl border-2 px-1 py-2 text-xs transition-all ${saillieTaureauId === taureau.id ? "border-green-700 bg-green-700 text-white" : "border-gray-200 text-gray-700"}`}
                        >
                          <span className="text-xl mb-0.5">🐂</span>
                          <span className="font-bold">{taureau.nopere ?? taureau.nupere}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className={farmBulls.length > 0 ? "mt-3" : ""}>
                    <p className="mb-1 text-xs font-medium text-gray-500">Rechercher ou ajouter un autre taureau</p>
                    <TaureauSearch
                      taureaux={farmBulls}
                      selectedId={farmBulls.some((taureau) => taureau.id === saillieTaureauId) ? "" : saillieTaureauId}
                      onSelect={(id, nom) => { setSaillieTaureauId(id ?? ""); setSaillieTaureauNom(id ? "" : nom); }}
                      onClear={() => { setSaillieTaureauId(""); setSaillieTaureauNom(""); }}
                    />
                  </div>
                  {saillieTaureauNom && !saillieTaureauId && (
                    <p className="text-xs text-yellow-700 mt-1 bg-yellow-50 px-3 py-1.5 rounded-lg">
                      Le taureau « {saillieTaureauNom} » sera créé automatiquement.
                    </p>
                  )}
                </div>
              )}

              {saillieType === "IA" && (
                <div className="space-y-3">
                  {iaBullsAffiches.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">IA déjà utilisés</label>
                      <div className="flex flex-wrap gap-2">
                        {iaBullsAffiches.map((t) => (
                          <button key={t.id} type="button"
                            onClick={() => { setIaSelectedId(iaSelectedId === t.id ? "" : t.id); setIaNupere(""); }}
                            className={`text-xs px-3 py-1.5 rounded-full border-2 font-medium transition-all ${iaSelectedId === t.id ? "bg-blue-600 text-white border-blue-600" : "border-gray-200 text-gray-600 bg-white"}`}>
                            {t.nopere ?? t.nupere}{t.traper && <span className="ml-1 opacity-70">· {t.traper}</span>}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 my-3">
                        <div className="h-px bg-gray-200 flex-1" />
                        <span className="text-xs text-gray-400">ou nouveau</span>
                        <div className="h-px bg-gray-200 flex-1" />
                      </div>
                    </div>
                  )}
                  <div className={`space-y-2 ${iaSelectedId ? "opacity-30 pointer-events-none" : ""}`}>
                    <input type="text" value={iaNupere} onChange={(e) => { setIaNupere(e.target.value); setIaSelectedId(""); }}
                      placeholder="Référence / N° paillette" className="w-full border border-gray-200 rounded-xl p-3 text-sm" />
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" value={iaNopere} onChange={(e) => { setIaNopere(e.target.value); setIaSelectedId(""); }}
                        placeholder="Nom taureau" className="border border-gray-200 rounded-xl p-3 text-sm" />
                      <input type="text" value={iaTraper} onChange={(e) => { setIaTraper(e.target.value); setIaSelectedId(""); }}
                        placeholder="Race / Origine" className="border border-gray-200 rounded-xl p-3 text-sm" />
                    </div>
                  </div>
                </div>
              )}

              {saillieError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">{saillieError}</div>
              )}
              <button type="submit" disabled={saving || (saillieAnimalIds.length === 0 && !saillieAnimalId) || !saillieDate}
                className="w-full bg-green-700 text-white py-3 rounded-xl font-semibold disabled:opacity-50">
                {saving ? "Enregistrement…" : saillieAnimalIds.length > 1 ? `Enregistrer pour ${saillieAnimalIds.length} vaches` : "Enregistrer la saillie"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Groupage ──────────────────────────────────────────────── */}
      {showGroupageForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white rounded-t-2xl w-full p-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-800">👥 Groupage — saillie multiple</h3>
              <button onClick={() => setShowGroupageForm(false)} className="text-gray-400 text-2xl leading-none">×</button>
            </div>
            <form onSubmit={handleGroupageSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <DateInput value={groupageDate} onChange={setGroupageDate} required
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setGroupageType("NATURELLE")}
                    className={`py-2.5 rounded-xl text-sm font-semibold border-2 ${groupageType === "NATURELLE" ? "bg-green-700 text-white border-green-700" : "border-gray-200 text-gray-600"}`}>
                    🐄 Naturelle
                  </button>
                  <button type="button" onClick={() => setGroupageType("IA")}
                    className={`py-2.5 rounded-xl text-sm font-semibold border-2 ${groupageType === "IA" ? "bg-blue-600 text-white border-blue-600" : "border-gray-200 text-gray-600"}`}>
                    💉 IA
                  </button>
                </div>
              </div>
              {groupageType === "NATURELLE" && farmBulls.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Taureau <span className="text-gray-400 font-normal">(optionnel)</span></label>
                  <div className="grid grid-cols-3 gap-2">
                    {farmBulls.map((t) => (
                      <button key={t.id} type="button"
                        onClick={() => setGroupageTaureauId(groupageTaureauId === t.id ? "" : t.id)}
                        className={`flex flex-col items-center py-2 px-1 rounded-xl border-2 text-xs transition-all ${groupageTaureauId === t.id ? "bg-green-700 text-white border-green-700" : "border-gray-200 text-gray-700"}`}>
                        <span className="text-xl mb-0.5">🐂</span>
                        <span className="font-bold">{t.nopere ?? t.nupere}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {groupageType === "IA" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Dose / Taureau IA <span className="text-gray-400 font-normal">(optionnel)</span></label>
                  <select
                    value={groupageTaureauId}
                    onChange={(e) => setGroupageTaureauId(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-3 text-sm bg-white"
                  >
                    <option value="">— Non précisé —</option>
                    {taureaux.map((t) => (
                      <option key={t.id} value={t.id}>{t.nopere ?? t.nupere}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Vaches sélectionnées <span className="text-green-700 font-bold">({groupageIds.length})</span>
                </label>
                <input type="text" value={groupageQuery} onChange={(e) => setGroupageQuery(e.target.value)}
                  placeholder="Filtrer par numéro ou nom…"
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm mb-2" />
                <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-100 divide-y divide-gray-50">
                  {groupageFiltered.slice(0, 30).map((v) => {
                    const sel = groupageIds.includes(v.id);
                    return (
                      <button key={v.id} type="button"
                        onClick={() => setGroupageIds((ids) => sel ? ids.filter((x) => x !== v.id) : [...ids, v.id])}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${sel ? "bg-green-50" : "hover:bg-gray-50"}`}>
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 ${sel ? "bg-green-700 border-green-700" : "border-gray-300"}`}>
                          {sel && <span className="text-white text-xs font-bold">✓</span>}
                        </div>
                        <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">{v.nutrav}</span>
                        <span className="text-sm text-gray-700">{v.nobovi ?? "Sans nom"}</span>
                      </button>
                    );
                  })}
                </div>
                {groupageIds.length > 0 && (
                  <button type="button" onClick={() => setGroupageIds([])}
                    className="text-xs text-red-400 mt-1 hover:text-red-600">Tout désélectionner</button>
                )}
              </div>
              {groupageError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">{groupageError}</div>
              )}
              <button type="submit" disabled={saving || groupageIds.length === 0 || !groupageDate}
                className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold disabled:opacity-50">
                {saving ? "Enregistrement…" : `Enregistrer pour ${groupageIds.length} vache${groupageIds.length > 1 ? "s" : ""}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {echoSessionCows.length > 0 && (
        <EchoFieldSessionModal
          vaches={echoSessionCows}
          taureaux={taureaux}
          onClose={() => setEchoSessionCows([])}
          onDone={async (count, actionsCount) => {
            window.dispatchEvent(new Event("cesam-echo-saved"));
            setEchoSessionCows([]);
            setSelectedAnimalIds([]);
            setSelectionMode(false);
            setMessage(`✓ ${count} résultat${count > 1 ? "s" : ""} enregistré${count > 1 ? "s" : ""}${actionsCount > 0 ? ` · ${actionsCount} action${actionsCount > 1 ? "s" : ""} ajoutée${actionsCount > 1 ? "s" : ""}` : ""}`);
            await fetchData(true);
          }}
        />
      )}
    </div>
  );
}

export default function ReproductionPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Chargement…</div>}>
      <ReproductionContent />
    </Suspense>
  );
}

type RecapRow = {id:string;animalId:string;saillieId:string|null;number:string;name:string|null;result:string;days:number|null;date:string|null;bull:string|null;bullId:string|null;observation:string|null;actions:string};
function EchoRecap({bulls}:{bulls:Taureau[]}) {
 const [day,setDay]=useState(()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris"}).format(new Date()));
 const [open,setOpen]=useState(false),[rows,setRows]=useState<RecapRow[]>([]),[status,setStatus]=useState(""),[notice,setNotice]=useState("");
 const [sort,setSort]=useState<keyof RecapRow>("number"),[descending,setDescending]=useState(false);
 const [edit,setEdit]=useState<RecapRow|null>(null),[saving,setSaving]=useState(false);
 const [durationUnit,setDurationUnit]=useState<"jours"|"mois">("jours");
 const [durationValue,setDurationValue]=useState("");
 const requestId=useRef(0);
 useEffect(()=>{const refresh=()=>{if(open&&!edit&&!saving)void load(day);};window.addEventListener("cesam-echo-saved",refresh);return()=>window.removeEventListener("cesam-echo-saved",refresh);},[open,day,edit,saving]);
 async function load(date:string) {
  if(!date)return; const token=++requestId.current;setDay(date);setOpen(true);setStatus("Chargement…");setRows([]);
  try {const response=await fetch("/api/echographies?date="+encodeURIComponent(date),{cache:"no-store"});if(!response.ok)throw Error();const result=await response.json();if(token===requestId.current){setRows(result);setStatus("");}}
  catch {if(token===requestId.current)setStatus("Impossible de charger la liste. Réessayez.");}
 }
 const columns:[keyof RecapRow,string][]=[["number","Numéro"],["name","Nom"],["date","Date"],["result","Résultat"],["days","Durée (j)"],["bull","Taureau"],["observation","Observations"],["actions","Actions programmées"]];
 const sorted=[...rows].sort((a,b)=>String(a[sort]??"").localeCompare(String(b[sort]??""),"fr",{numeric:true})*(descending?-1:1));
 const display=(r:RecapRow,k:keyof RecapRow)=>k==="date"?r.date?.slice(0,10)||"—":k==="result"?r.result==="PLEINE"?"Pleine":"Vide":String(r[k]??"—");
 const totals="Total : "+rows.length+" · Pleines : "+rows.filter(r=>r.result==="PLEINE").length+" · Vides : "+rows.filter(r=>r.result==="VIDE").length;
 const summary=["Échographies du "+day,totals,columns.map(c=>c[1]).join(" | "),...sorted.map(r=>columns.map(c=>display(r,c[0])).join(" | "))].join("\n");
 async function save(){
  if(!edit||saving)return;
  const days=durationUnit==="mois"?Math.round(Number(durationValue.replace(",","."))*30):Number(durationValue.replace(",","."));
  if(edit.result==="PLEINE"&&(!Number.isInteger(days)||days<1||days>285)){setNotice("Durée de gestation invalide.");return;}
  setSaving(true);setNotice("");
  try {const response=await fetch("/api/echographies",{method:edit.saillieId?"POST":"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:edit.id,animalId:edit.animalId,saillieId:edit.saillieId,date:day,resultat:edit.result,joursGestation:edit.result==="PLEINE"?days:null,remarque:edit.observation,updateTaureau:true,taureauId:edit.bullId})});if(!response.ok)throw Error();setEdit(null);await load(day);}
  catch{setNotice("Correction non confirmée. Vérifiez avant de réessayer.");}finally{setSaving(false);}
 }
 return <div className="w-full min-w-0">
 <button type="button" className="min-h-11 rounded-xl bg-white border px-3 font-bold" onClick={()=>void load(day)}>Échographies réalisées</button>
 {open&&<section className="mt-2 rounded-xl bg-white p-3 border">
 <div className="flex flex-wrap gap-2 items-center"><h3 className="font-bold">Compte rendu des échographies</h3><input aria-label="Date des échographies" type="date" value={day} disabled={saving} onChange={e=>{setEdit(null);void load(e.target.value);}}/><button onClick={()=>void load(day)} disabled={saving}>Actualiser</button><button disabled={saving} onClick={()=>{setOpen(false);setEdit(null);}}>Fermer</button></div>
 {notice&&<p role="status">{notice}</p>}
 {status?<p role="status">{status}</p>:<><p>{totals}</p>
 <div className="flex gap-2 flex-wrap"><button className="min-h-11 border rounded px-3" onClick={()=>{const w=window.open("","_blank");if(!w){setNotice("Autorisez les fenêtres pour imprimer.");return;}const h=w.document.createElement("h2");h.textContent="Échographies du "+day;w.document.body.append(h);const p=w.document.createElement("p");p.textContent=totals;w.document.body.append(p);const t=w.document.createElement("table");t.style.cssText="border-collapse:collapse;width:100%;font:12px sans-serif";for(const values of [columns.map(c=>c[1]),...sorted.map(r=>columns.map(c=>display(r,c[0])))]){const tr=t.insertRow();for(const v of values){const td=tr.insertCell();td.textContent=v;td.style.cssText="border:1px solid #999;padding:5px";}}w.document.body.append(t);w.print();}}>Imprimer</button><button className="min-h-11 border rounded px-3" onClick={async()=>{try{if(navigator.share)await navigator.share({text:summary});else{await navigator.clipboard.writeText(summary);setNotice("Compte rendu copié.");}}catch{setNotice("Partage non effectué.");}}}>Partager / copier (WhatsApp)</button></div>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{columns.map(([k,label])=><th key={k} aria-sort={sort===k?(descending?"descending":"ascending"):"none"}><button className="min-h-11 px-2" onClick={()=>{setDescending(sort===k?!descending:false);setSort(k);}}>{label}{sort===k?(descending?" ↓":" ↑"):""}</button></th>)}<th>Correction</th></tr></thead><tbody>{sorted.map(r=><tr key={r.id} className="border-t">{columns.map(([k])=><td className="p-2" key={k}>{display(r,k)}</td>)}<td><button disabled={saving} className="min-h-11 underline" onClick={()=>{setEdit({...r});setDurationUnit("jours");setDurationValue(r.days===null?"":String(r.days));setNotice("");}}>Modifier</button>{!r.saillieId&&<span className="block text-xs">Sans saillie</span>}</td></tr>)}</tbody></table></div>
 {edit&&<div className="border rounded p-3 mt-2 space-y-2"><h4>Modifier {edit.number}</h4><label>Résultat <select disabled={saving} value={edit.result} onChange={e=>setEdit({...edit,result:e.target.value})}><option value="PLEINE">Pleine</option><option value="VIDE">Vide</option></select></label>{edit.result==="PLEINE"&&<div><label>Durée de gestation <input inputMode="decimal" value={durationValue} onChange={e=>setDurationValue(e.target.value)}/></label><select aria-label="Unité de gestation" value={durationUnit} onChange={e=>{const unit=e.target.value as "jours"|"mois";const n=Number(durationValue.replace(",","."));if(durationValue.trim()&&Number.isFinite(n))setDurationValue(String(unit==="mois"?Math.round(n/30*100)/100:Math.round(n*30)));setDurationUnit(unit);}}><option value="jours">Jours</option><option value="mois">Mois (30 jours environ)</option></select></div>}<label className="block">Taureau <select disabled={saving||edit.result!=="PLEINE"} value={edit.bullId??""} onChange={e=>setEdit({...edit,bullId:e.target.value||null})}><option value="">Non renseigné</option>{[...bulls].sort((a,b)=>Number(!a.nopere)-Number(!b.nopere)||(a.nopere||a.nupere).localeCompare(b.nopere||b.nupere)).map(b=><option key={b.id} value={b.id}>{b.nopere||b.nupere}</option>)}</select></label><label className="block">Observations <textarea className="block border w-full" value={edit.observation??""} onChange={e=>setEdit({...edit,observation:e.target.value})}/></label><button disabled={saving} className="border rounded p-2" onClick={()=>void save()}>Enregistrer la correction</button> <button disabled={saving} onClick={()=>setEdit(null)}>Annuler</button></div>}
 </>}
 </section>}
 </div>;
}
