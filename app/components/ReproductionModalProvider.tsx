"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { canonicalName, fullNational } from "@/lib/bull-identity";
import { bullNumbers, bullPickerMatches } from "@/lib/bull-picker";
import { BOVINE_BREED_CODES, bovineBreedMatches, exactBovineBreedCode } from "@/lib/bovine-breed-codes";
import { ACTION_VISUALS } from "@/components/action-visuals";
import {
  showOriginConfirmation,
  TRANSIENT_MODAL_HISTORY_KEY,
} from "@/lib/origin-navigation";

export interface ReproductionModalAnimal {
  id: string;
  nutrav: string;
  nom?: string | null;
}

interface InitialBull {
  id?: string | null;
  reference?: string | null;
  nom?: string | null;
}

export interface ReproductionModalRequest {
  action: "chaleur" | "saillie";
  animals: ReproductionModalAnimal[];
  type?: "NATURELLE" | "IA";
  date?: string;
  initialBull?: InitialBull | null;
  simulationAware?: boolean;
}

interface Bull {
  id: string;
  nupere: string;
  nopere: string | null;
  present: boolean;
  traper: string | null;
  breedCode?: string | null;
}

interface ReproductionModalContextValue {
  openReproductionModal: (request: ReproductionModalRequest) => void;
}

const ReproductionModalContext = createContext<ReproductionModalContextValue | null>(null);
const MODAL_HISTORY_KEY = "__cesamReproductionModal";
const ChaleurIcon = ACTION_VISUALS.chaleur.icon;
const SaillieIcon = ACTION_VISUALS.saillieIA.icon;

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

function localTimeValue(date = new Date()) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function ReproductionActionModal({
  request,
  onClose,
  onSaved,
}: {
  request: ReproductionModalRequest;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [date, setDate] = useState(request.date || localDateValue());
  const [time, setTime] = useState(localTimeValue());
  const [notes, setNotes] = useState("");
  const [type, setType] = useState<"NATURELLE" | "IA">(request.type ?? "NATURELLE");
  const [bulls, setBulls] = useState<Bull[]>([]);
  const [bullsLoading, setBullsLoading] = useState(request.action === "saillie");
  const [selectedBullId, setSelectedBullId] = useState(request.initialBull?.id ?? "");
  const [naturalBullName, setNaturalBullName] = useState(
    request.type === "NATURELLE" ? request.initialBull?.nom ?? "" : ""
  );
  const [iaQuery, setIaQuery] = useState(
    request.type === "IA" ? request.initialBull?.nom || request.initialBull?.reference || "" : ""
  );
  const [newBull, setNewBull] = useState(false);
  const [iaNational, setIaNational] = useState("");
  const [iaWork, setIaWork] = useState("");
  const [iaName, setIaName] = useState("");
  const [iaBreed, setIaBreed] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (request.action !== "saillie") return;
    let active = true;
    fetch("/api/taureaux", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data: { taureaux?: Bull[] }) => {
        if (active) setBulls(data.taureaux ?? []);
      })
      .catch(() => {
        if (active) setError("Impossible de charger la liste des taureaux.");
      })
      .finally(() => {
        if (active) setBullsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [request.action]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const animalIds = request.animals.map((animal) => animal.id);
  const farmBulls = bulls.filter((bull) => bull.present);
  // Un reproducteur IA peut avoir été enregistré anciennement comme présent.
  // Ne pas le masquer, sinon l’utilisateur recrée une fiche en doublon.
  const iaBulls = type === "IA" ? bulls.filter(bull => bullPickerMatches(bull, iaQuery)) : [];
  const visibleBulls = iaBulls.slice(0, iaQuery.trim() ? 80 : 6);
  const selectedBull = bulls.find(bull => bull.id === selectedBullId);
  const selectedBreed = exactBovineBreedCode(iaBreed);
  const suggestedBreeds = selectedBreed ? [] : bovineBreedMatches(iaBreed).slice(0, 6);
  const fieldClass = "w-full min-w-0 rounded-xl border border-gray-200 p-3 text-base";

  function simulatedWriteIsBlocked() {
    if (!request.simulationAware) return false;
    const scenario = document.querySelector<HTMLSelectElement>("[data-reproduction-preview-scenario]");
    if (!scenario || scenario.value === "real") return false;
    setError("Revenez sur Données réelles pour enregistrer un événement.");
    return true;
  }

  async function submitHeat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || simulatedWriteIsBlocked()) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/chaleurs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animalIds,
          date,
          observedAt: new Date(`${date}T${time}`).toISOString(),
          notes: notes.trim() || null,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Enregistrement impossible");
      const baseMessage = animalIds.length > 1
        ? `✓ Chaleur enregistrée pour ${animalIds.length} vaches !`
        : "✓ Chaleur enregistrée !";
      onSaved(result?.duplicateWarning
        ? `${baseMessage} Attention : une chaleur existait déjà à cette date.`
        : baseMessage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La chaleur n’a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  }

  async function createBullIfNeeded() {
    if (selectedBullId) {
      const chosen = bulls.find((bull) => bull.id === selectedBullId);
      if (type === "IA" && chosen && !fullNational(chosen.nupere) && bulls.some((bull) =>
        fullNational(bull.nupere) && canonicalName(bull.nopere) === canonicalName(chosen.nopere)
      )) {
        throw new Error("Cette ancienne référence a une fiche avec numéro national complet. Sélectionne la fiche complète pour l'IA.");
      }
      return selectedBullId;
    }
    if (type === "NATURELLE" && naturalBullName.trim()) {
      const response = await fetch("/api/taureaux", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nupere: naturalBullName.trim(),
          nopere: naturalBullName.trim(),
          present: true,
        }),
      });
      if (response.status === 409) {
        const details = await response.json().catch(() => null);
        throw new Error(details?.error ?? "Taureau déjà enregistré : sélectionne sa fiche.");
      }
      const created = await response.json().catch(() => null);
      if (!response.ok) throw new Error(created?.error ?? "Création du taureau impossible");
      return created.id as string;
    }
    if (type === "IA") {
      if (!newBull) throw new Error("Choisis un taureau dans les résultats, ou ouvre « Ajouter un taureau ».");
      if (!iaName.trim() || (!iaNational.trim() && !iaWork.trim())) {
        throw new Error("Saisis le nom et au moins un numéro du taureau.");
      }
      if (iaBreed.trim() && !selectedBreed) throw new Error("Choisis une race proposée ou laisse ce champ vide.");
      const response = await fetch("/api/taureaux", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ficheIA: true,
          nupere: iaNational.trim() || null,
          nopere: iaName.trim(),
          traper: iaWork.trim() || null,
          numeroACompleter: !iaNational.trim(),
          breedCode: selectedBreed,
          present: false,
        }),
      });
      const created = await response.json().catch(() => null);
      if (!response.ok) throw new Error(created?.error ?? "Création du taureau impossible");
      // Si l’enregistrement de la saillie échoue, ne recrée pas le taureau lors d’un nouvel essai.
      setBulls(previous => [...previous, { ...created, breedCode: selectedBreed }]);
      setSelectedBullId(created.id);
      setNewBull(false);
      return created.id as string;
    }
    return undefined;
  }

  async function submitBreeding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || simulatedWriteIsBlocked()) return;
    setSaving(true);
    setError("");
    try {
      const taureauId = await createBullIfNeeded();
      const response = await fetch("/api/saillies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animalIds, date, type, taureauId }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Enregistrement impossible");
      onSaved(animalIds.length > 1
        ? `✓ Saillie enregistrée pour ${animalIds.length} vaches !`
        : "✓ Saillie enregistrée !");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La saillie n’a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={request.action === "chaleur" ? "Enregistrer une chaleur" : "Enregistrer une saillie ou une IA"}
      className="fixed inset-0 z-[65] flex items-end justify-center bg-black/50 sm:items-center"
      onClick={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800">
            {request.action === "chaleur"
              ? <ChaleurIcon size={20} className="text-pink-600" />
              : <SaillieIcon size={20} className="text-fuchsia-600" />}
            {request.action === "chaleur" ? "Chaleur" : "Saillie / IA"}
          </h3>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="inline-flex size-10 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3">
          <p className="mb-1 text-xs font-semibold text-green-800">
            {request.animals.length} vache{request.animals.length > 1 ? "s" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {request.animals.map((animal) => (
              <span key={animal.id} className="rounded-lg border border-green-200 bg-white px-2 py-1 text-xs text-gray-700">
                <span className="font-mono font-semibold">{animal.nutrav}</span>
                {animal.nom ? ` — ${animal.nom}` : ""}
              </span>
            ))}
          </div>
        </div>

        {request.action === "chaleur" ? (
          <form onSubmit={submitHeat} className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
              <div>
                <label htmlFor="global-heat-date" className="mb-1 block text-sm font-medium text-gray-700">Date d’observation</label>
                <input id="global-heat-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required className="w-full rounded-xl border border-gray-200 p-3 text-sm" />
              </div>
              <div>
                <label htmlFor="global-heat-time" className="mb-1 block text-sm font-medium text-gray-700">Heure</label>
                <input id="global-heat-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} required className="w-full rounded-xl border border-gray-200 p-3 text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="global-heat-notes" className="mb-1 block text-sm font-medium text-gray-700">Notes <span className="font-normal text-gray-400">(optionnel)</span></label>
              <input id="global-heat-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="ex : chaleur forte, montée, mucus…" className="w-full rounded-xl border border-gray-200 p-3 text-sm" />
            </div>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={saving || !date || !time || animalIds.length === 0} className="w-full rounded-xl bg-pink-600 py-3 font-semibold text-white disabled:opacity-50">
              {saving ? "Enregistrement…" : animalIds.length > 1 ? `Enregistrer pour ${animalIds.length} vaches` : "Enregistrer la chaleur"}
            </button>
          </form>
        ) : (
          <form onSubmit={submitBreeding} className="space-y-4">
            <div>
              <label htmlFor="global-breeding-date" className="mb-1 block text-sm font-medium text-gray-700">Date</label>
              <input id="global-breeding-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required className="w-full rounded-xl border border-gray-200 p-3 text-sm" />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700">Type</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setType("NATURELLE")} className={`rounded-xl border-2 py-3 text-sm font-semibold ${type === "NATURELLE" ? "border-green-700 bg-green-700 text-white" : "border-gray-200 text-gray-600"}`}>🐄 Naturelle</button>
                <button type="button" onClick={() => setType("IA")} className={`rounded-xl border-2 py-3 text-sm font-semibold ${type === "IA" ? "border-blue-600 bg-blue-600 text-white" : "border-gray-200 text-gray-600"}`}>💉 Insémination</button>
              </div>
            </div>

            {bullsLoading && <p className="text-sm text-gray-500">Chargement des taureaux…</p>}
            {!bullsLoading && type === "NATURELLE" && (
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">Taureau <span className="font-normal text-gray-400">(optionnel)</span></label>
                {farmBulls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {farmBulls.map((bull) => (
                      <button key={bull.id} type="button" aria-pressed={selectedBullId === bull.id} onClick={() => { setSelectedBullId((id) => id === bull.id ? "" : bull.id); setNaturalBullName(""); }} className={`flex min-h-20 flex-col items-center justify-center rounded-xl border-2 px-1 py-2 text-xs ${selectedBullId === bull.id ? "border-green-700 bg-green-700 text-white" : "border-gray-200 text-gray-700"}`}>
                        <span className="text-xl">🐂</span>
                        <span className="font-bold">{bull.nopere ?? bull.nupere}</span>
                      </button>
                    ))}
                  </div>
                )}
                <input value={naturalBullName} onChange={(event) => { setNaturalBullName(event.target.value); setSelectedBullId(""); }} placeholder="Rechercher ou ajouter un autre taureau" className="mt-3 w-full rounded-xl border border-gray-200 p-3 text-sm" />
                {naturalBullName && !selectedBullId && <p className="mt-1 rounded-lg bg-yellow-50 px-3 py-1.5 text-xs text-yellow-700">Le taureau « {naturalBullName} » sera créé automatiquement.</p>}
              </div>
            )}

            {!bullsLoading && type === "IA" && (
              <div className="space-y-3">
                <label htmlFor="ia-bull-search" className="block text-sm font-medium text-gray-700">Rechercher un taureau</label>
                <input id="ia-bull-search" type="search" autoComplete="off" value={iaQuery}
                  onChange={event => { setIaQuery(event.target.value); setSelectedBullId(""); setNewBull(false); setError(""); }}
                  placeholder="Nom, n° national ou de travail" className={fieldClass} />
                {selectedBull && !newBull ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-900">
                    <span><strong>Choisi :</strong> {selectedBull.nopere || bullNumbers(selectedBull).number || bullNumbers(selectedBull).work || "Taureau à compléter"}</span>
                    <button type="button" className="shrink-0 underline" onClick={() => setSelectedBullId("")}>Changer</button>
                  </div>
                ) : !newBull && (
                  <>
                    <p className="text-xs text-gray-600" aria-live="polite">
                      {iaQuery.trim()
                        ? iaBulls.length === 0 ? "Aucun taureau trouvé." : `${iaBulls.length} résultat${iaBulls.length > 1 ? "s" : ""}${iaBulls.length > visibleBulls.length ? " : précise la recherche" : ""}`
                        : iaBulls.length > visibleBulls.length ? "Tape les premières lettres ou chiffres pour filtrer." : ""}
                    </p>
                    {visibleBulls.length > 0 && (
                      <ul className="max-h-44 overflow-y-auto overscroll-contain divide-y rounded-xl border border-gray-200">
                        {visibleBulls.map(bull => {
                          const { number, work } = bullNumbers(bull);
                          const legacy = !number && !work && !bull.nupere.startsWith("A_COMPLETER_") ? bull.nupere : null;
                          const title = bull.nopere || number || work || legacy || "Taureau à compléter";
                          const breed = bull.breedCode ? BOVINE_BREED_CODES[bull.breedCode] : null;
                          const details = [number && number !== title ? number : null, work ? `Travail : ${work}` : null, legacy && legacy !== title ? legacy : null, breed].filter(Boolean).join(" · ");
                          return <li key={bull.id}>
                            <button type="button" onClick={() => { setSelectedBullId(bull.id); setError(""); }}
                              className="w-full px-3 py-2 text-left hover:bg-blue-50 focus-visible:bg-blue-50">
                              <span className="block break-words text-sm font-semibold text-gray-900">{title}</span>
                              {details && <span className="block break-words text-xs text-gray-600">{details}</span>}
                            </button>
                          </li>;
                        })}
                      </ul>
                    )}
                    <button type="button" className="text-sm font-semibold text-blue-700 underline"
                      onClick={() => { setNewBull(true); setSelectedBullId(""); setError(""); }}>
                      + Ajouter un taureau
                    </button>
                  </>
                )}
                {newBull && (
                  <fieldset className="min-w-0 space-y-3 rounded-xl border border-blue-200 p-3">
                    <legend className="px-1 text-sm font-semibold text-gray-800">Nouveau taureau</legend>
                    <label className="block text-sm font-medium text-gray-700">
                      Nom du taureau
                      <input value={iaName} maxLength={120} onChange={event => setIaName(event.target.value)} className={fieldClass} />
                    </label>
                    <p className="text-xs text-gray-600">Un seul numéro suffit. Tu pourras compléter le numéro national plus tard.</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-gray-700">
                        N° national
                        <input value={iaNational} onChange={event => setIaNational(event.target.value)} className={fieldClass} />
                      </label>
                      <label className="block text-sm font-medium text-gray-700">
                        N° de travail
                        <input value={iaWork} maxLength={40} onChange={event => setIaWork(event.target.value)} className={fieldClass} />
                      </label>
                    </div>
                    <label className="block text-sm font-medium text-gray-700">
                      Race ou code <span className="font-normal text-gray-500">(facultatif)</span>
                      <input value={iaBreed} autoComplete="off" onChange={event => setIaBreed(event.target.value)}
                        placeholder="Ex. 79 ou Blonde d’Aquitaine" className={fieldClass} />
                    </label>
                    {selectedBreed && <p className="text-sm text-green-800">{selectedBreed} · {BOVINE_BREED_CODES[selectedBreed]}</p>}
                    {suggestedBreeds.length > 0 && (
                      <ul className="divide-y rounded-lg border border-gray-200">
                        {suggestedBreeds.map(([code, breed]) => (
                          <li key={code}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-blue-50"
                            onClick={() => setIaBreed(code)}>{code} · {breed}</button></li>
                        ))}
                      </ul>
                    )}
                    <button type="button" className="text-sm text-blue-700 underline" onClick={() => { setNewBull(false); setError(""); }}>
                      Revenir aux taureaux enregistrés
                    </button>
                  </fieldset>
                )}
              </div>
            )}

            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={saving || !date || animalIds.length === 0} className="w-full rounded-xl bg-green-700 py-3 font-semibold text-white disabled:opacity-50">
              {saving ? "Enregistrement…" : animalIds.length > 1 ? `Enregistrer pour ${animalIds.length} vaches` : "Enregistrer la saillie"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ReproductionModalProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [request, setRequest] = useState<ReproductionModalRequest | null>(null);
  const historyEntryActive = useRef(false);

  const closeModal = useCallback(() => {
    setRequest(null);
    if (historyEntryActive.current && window.history.state?.[MODAL_HISTORY_KEY]) {
      historyEntryActive.current = false;
      window.history.back();
    } else {
      window.sessionStorage.removeItem(TRANSIENT_MODAL_HISTORY_KEY);
    }
  }, []);

  useEffect(() => {
    const closeOnBack = () => {
      window.sessionStorage.removeItem(TRANSIENT_MODAL_HISTORY_KEY);
      if (!historyEntryActive.current) return;
      historyEntryActive.current = false;
      setRequest(null);
    };
    window.addEventListener("popstate", closeOnBack);
    return () => window.removeEventListener("popstate", closeOnBack);
  }, []);

  const openReproductionModal = useCallback((nextRequest: ReproductionModalRequest) => {
    if (nextRequest.animals.length === 0) return;
    if (!historyEntryActive.current) {
      window.history.pushState(
        { ...window.history.state, [MODAL_HISTORY_KEY]: true },
        "",
        window.location.href
      );
      historyEntryActive.current = true;
      window.sessionStorage.setItem(TRANSIENT_MODAL_HISTORY_KEY, "1");
    }
    setRequest(nextRequest);
  }, []);

  const handleSaved = useCallback((message: string) => {
    setRequest(null);
    showOriginConfirmation(message);
    router.refresh();
    if (historyEntryActive.current && window.history.state?.[MODAL_HISTORY_KEY]) {
      historyEntryActive.current = false;
      window.history.back();
    } else {
      window.sessionStorage.removeItem(TRANSIENT_MODAL_HISTORY_KEY);
    }
  }, [router]);

  return (
    <ReproductionModalContext.Provider value={{ openReproductionModal }}>
      {children}
      {request && (
        <ReproductionActionModal
          request={request}
          onClose={closeModal}
          onSaved={handleSaved}
        />
      )}
    </ReproductionModalContext.Provider>
  );
}

export function LabReproductionModalProvider({ children }: { children: ReactNode }) {
  return <ReproductionModalContext.Provider value={{ openReproductionModal: () => {} }}>{children}</ReproductionModalContext.Provider>;
}

export function useReproductionModal() {
  const context = useContext(ReproductionModalContext);
  if (!context) throw new Error("useReproductionModal doit être utilisé dans ReproductionModalProvider");
  return context;
}
