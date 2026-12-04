"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { CAUSES_MORTALITE, CAUSES_MORTALITE_LABELS } from "@/lib/utils";
import RecordActionsMenu from "@/components/RecordActionsMenu";
import { groupedSaleTotal, toggleAnimalSelection, uniqueAnimalIds } from "@/lib/grouped-sale";
import MarchandSelect from "./MarchandSelect";

export type SortieNature = "VENTE" | "MORT";
export type SortieCategorie = "VEAU" | "GENISSE" | "VACHE" | "TAUREAU";
export type ModeVente = "VIF" | "CARCASSE";

export interface SortieAnimalOption {
  id: string;
  nutrav: string;
  nobovi: string | null;
  sexbov?: string;
  danais?: Date | string | null;
  categorie?: string | null;
  poidsVif?: number | null;
}

export interface SortieEditorValues {
  animalId: string;
  animalIds?: string[];
  animalWeights?: Record<string, number | null>;
  animalPrices?: Record<string, number | null>;
  date: string;
  nature: SortieNature;
  categorieSortie: SortieCategorie;
  sexeSortie: string;
  modeVente: ModeVente | null;
  acheteur: string | null;
  poidsVifVente: number | null;
  prixKgVif: number | null;
  poidsCarcasse: number | null;
  prixKgCarcasse: number | null;
  prixDefinitifHT: number | null;
  notes: string | null;
  causeMortalite: string | null;
  confirmeAttente: boolean;
}

interface InitialValues {
  animalId?: string;
  date: string;
  nature: SortieNature;
  categorieSortie?: string | null;
  sexeSortie?: string | null;
  modeVente?: string | null;
  acheteur?: string | null;
  poidsVifVente?: number | null;
  prixKgVif?: number | null;
  poidsCarcasse?: number | null;
  prixKgCarcasse?: number | null;
  prixDefinitifHT?: number | null;
  notes?: string | null;
  causeMortalite?: string | null;
}

interface AttenteInfo {
  viandeInterdite?:boolean;
  laitInterdit?:boolean;
  viandeInconnue?:boolean;
  laitInconnu?:boolean;
  enAttente: boolean;
  enAttenteViande: boolean;
  dateFinAttenteViande: string | null;
  medicamentNom: string | null;
}

interface Props {
  title: string;
  initial: InitialValues;
  animalLabel?: string;
  animals?: SortieAnimalOption[];
  initialAnimalIds?: string[];
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (values: SortieEditorValues) => Promise<void>;
  onDelete?: () => Promise<void>;
}

const CATEGORIES: Array<{ value: SortieCategorie; label: string }> = [
  { value: "VEAU", label: "Veau" },
  { value: "GENISSE", label: "Génisse" },
  { value: "VACHE", label: "Vache" },
  { value: "TAUREAU", label: "Taureau" },
];

function nombreInitial(value: number | null | undefined) {
  return value == null ? "" : String(Math.round(value * 100) / 100);
}

export function categorieSortieAnimal(categorie?: string | null, sexe?: string): SortieCategorie {
  const valeur = (categorie ?? "").toUpperCase();
  if (valeur.includes("GENISSE")) return "GENISSE";
  if (valeur.includes("VELLE") || valeur.includes("VEAU")) return "VEAU";
  if (valeur.includes("TAUREAU")) return "TAUREAU";
  if (valeur.includes("VACHE")) return "VACHE";
  return sexe === "F" ? "VACHE" : "VEAU";
}


function AnimalOptionLabel({ animal }: { animal: SortieAnimalOption }) {
  const birth = animal.danais ? new Date(animal.danais) : null;
  const now = new Date();
  let age = "";
  if (birth && Number.isFinite(birth.getTime()) && birth <= now) {
    const months = (now.getUTCFullYear() - birth.getUTCFullYear()) * 12 + now.getUTCMonth() - birth.getUTCMonth() - (now.getUTCDate() < birth.getUTCDate() ? 1 : 0);
    age = months < 1 ? "< 1 mois" : months < 24 ? `${months} mois` : `${Math.floor(months / 12)} ans${months % 12 ? ` ${months % 12} m` : ""}`;
  }
  return <span className="flex min-w-0 flex-1 items-center gap-2">
    <strong className="shrink-0 text-sm text-gray-900">{animal.nutrav}</strong>
    {(animal.sexbov === "F" || animal.sexbov === "M") && <span aria-label={animal.sexbov === "F" ? "Femelle" : "Mâle"} className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${animal.sexbov === "F" ? "bg-pink-50 text-pink-800" : "bg-blue-50 text-blue-800"}`}>{animal.sexbov}</span>}
    <span className="min-w-0 flex-1 truncate text-sm font-normal text-gray-700">{animal.nobovi ?? "Sans nom"}</span>
    {age && <span className="shrink-0 text-xs font-normal text-gray-500">{age}</span>}
  </span>;
}

export default function SortieEditorModal({ title, initial, animalLabel, animals, initialAnimalIds, submitLabel = "Enregistrer", onClose, onSubmit, onDelete }: Props) {
  const multiSelect = initialAnimalIds !== undefined;
  const [animalId, setAnimalId] = useState(initial.animalId ?? "");
  const [animalSearch, setAnimalSearch] = useState("");
  const [causeOptions, setCauseOptions] = useState<string[]>([]);
  const [causeSearch, setCauseSearch] = useState(initial.causeMortalite ? (CAUSES_MORTALITE_LABELS[initial.causeMortalite] ?? initial.causeMortalite) : "");
  const [causeFocused, setCauseFocused] = useState(false);
  const [animalIds, setAnimalIds] = useState(() => uniqueAnimalIds(initialAnimalIds));
  const [liveWeights, setLiveWeights] = useState<Record<string, string>>(() => Object.fromEntries(
    (animals ?? []).map((animal) => [animal.id, nombreInitial(animal.poidsVif)]),
  ));
  const [date, setDate] = useState(initial.date);
  const [nature, setNature] = useState<SortieNature>(initial.nature);
  const [categorieSortie, setCategorieSortie] = useState<SortieCategorie>((initial.categorieSortie as SortieCategorie) || "VEAU");
  const [sexeSortie, setSexeSortie] = useState(initial.sexeSortie ?? "F");
  const [modeVente, setModeVente] = useState<ModeVente>((initial.modeVente as ModeVente) || "VIF");
  const [carcassWeights, setCarcassWeights] = useState<Record<string, string>>({});
  const [livePrices, setLivePrices] = useState<Record<string, string>>({});
  const [carcassPrices, setCarcassPrices] = useState<Record<string, string>>({});
  const animalWeights = modeVente === "VIF" ? liveWeights : carcassWeights;
  const setAnimalWeights = modeVente === "VIF" ? setLiveWeights : setCarcassWeights;
  const animalPrices = modeVente === "VIF" ? livePrices : carcassPrices;
  const setAnimalPrices = modeVente === "VIF" ? setLivePrices : setCarcassPrices;
  const [acheteur, setAcheteur] = useState(initial.acheteur ?? "");
  const [poidsVifVente, setPoidsVifVente] = useState(nombreInitial(initial.poidsVifVente));
  const [prixKgVif, setPrixKgVif] = useState(nombreInitial(initial.prixKgVif));
  const [poidsCarcasse, setPoidsCarcasse] = useState(nombreInitial(initial.poidsCarcasse));
  const [prixKgCarcasse, setPrixKgCarcasse] = useState(nombreInitial(initial.prixKgCarcasse));
  const [prixDefinitifHT, setPrixDefinitifHT] = useState(nombreInitial(initial.prixDefinitifHT));
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [causeMortalite, setCauseMortalite] = useState(initial.causeMortalite ?? "");
  const [attenteInfo, setAttenteInfo] = useState<AttenteInfo | null>(null);
  const [confirmeAttente, setConfirmeAttente] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredAnimals = useMemo(() => (animals ?? []).filter((animal) => `${animal.nutrav} ${animal.nobovi ?? ""}`.toLocaleLowerCase("fr").includes(animalSearch.trim().toLocaleLowerCase("fr"))), [animals, animalSearch]);
  const selectedAnimals = useMemo(() => {
    const byId = new Map(animals?.map((animal) => [animal.id, animal]));
    return animalIds.flatMap((id) => {
      const animal = byId.get(id);
      return animal ? [animal] : [];
    });
  }, [animals, animalIds]);
  const normalizeCause = (v: string) => v.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const availableCauses = useMemo(() => [...new Set(["Inconnue", ...CAUSES_MORTALITE, ...causeOptions, ...(causeMortalite ? [causeMortalite] : [])])].sort((a, b) => (CAUSES_MORTALITE_LABELS[a] ?? a).localeCompare(CAUSES_MORTALITE_LABELS[b] ?? b, "fr")), [causeOptions, causeMortalite]);
  useEffect(() => { if (nature !== "MORT") return; let active = true; fetch("/api/sorties/causes").then((r) => { if (!r.ok) throw new Error("Causes indisponibles"); return r.json(); }).then((causes) => { if (active && Array.isArray(causes)) setCauseOptions(causes.filter((cause): cause is string => typeof cause === "string")); }).catch(() => {}); return () => { active = false; }; }, [nature]);
  const poidsActif = modeVente === "VIF" ? poidsVifVente : poidsCarcasse;
  const prixActif = modeVente === "VIF" ? prixKgVif : prixKgCarcasse;
  const montantCalcule = useMemo(() => {
    if (multiSelect) return groupedSaleTotal(animalIds, animalWeights, prixActif, animalPrices);
    if (nature !== "VENTE" || !poidsActif || !prixActif) return null;
    const montant = parseFloat(poidsActif) * parseFloat(prixActif);
    return Number.isFinite(montant) ? Math.round(montant * 100) / 100 : null;
  }, [animalIds, animalWeights, animalPrices, multiSelect, nature, poidsActif, prixActif]);
  const knownWeights = animalIds.map(id => Number((animalWeights[id] ?? "").replace(",", "."))).filter(w => Number.isFinite(w) && w > 0);
  const knownWeightCount = knownWeights.length;
  const totalWeight = knownWeights.reduce((sum,w) => sum+w,0);
  const pricedWeight = animalIds.reduce((sum,id) => groupedSaleTotal([id],animalWeights,prixActif,animalPrices) === null ? sum : sum + Number(animalWeights[id].replace(",", ".")),0);
  const weightedPrice = montantCalcule !== null && pricedWeight > 0 ? montantCalcule / pricedWeight : null;
  const partialTotal = multiSelect && animalIds.some(id => groupedSaleTotal([id], animalWeights, prixActif, animalPrices) === null);

  useEffect(() => {
    if (multiSelect) return;
    const animal = animals?.find((item) => item.id === animalId);
    if (!animal) return;
    setCategorieSortie(categorieSortieAnimal(animal.categorie, animal.sexbov));
    setSexeSortie(animal.sexbov === "M" ? "M" : "F");
  }, [animalId, animals, multiSelect]);

  useEffect(() => {
    if (multiSelect) return;
    setConfirmeAttente(false);
    if (!animalId) { setAttenteInfo(null); return; }
    fetch(`/api/traitements/attente?animalId=${animalId}`).then((r) => r.json()).then(setAttenteInfo).catch(() => setAttenteInfo(null));
  }, [animalId, multiSelect]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if ((multiSelect ? animalIds.length === 0 : animals && !animalId) || !date || (!multiSelect && (!categorieSortie || !sexeSortie))) {
      setError(multiSelect ? "Sélectionne au moins un animal et une date." : "Animal, date, catégorie et sexe sont obligatoires");
      return;
    }
    if (nature === "MORT" && !causeMortalite) {
      setError("La cause de mortalité est obligatoire");
      return;
    }
    if(nature==="VENTE" && modeVente==="CARCASSE" && (attenteInfo?.viandeInconnue||attenteInfo?.viandeInterdite)){setError(attenteInfo?.viandeInterdite?"Restriction viande : vérifier avec le vétérinaire.":"Délai viande inconnu : complète le traitement avant la sortie.");return;}
    if (nature === "VENTE" && modeVente === "CARCASSE" && attenteInfo?.enAttenteViande && !confirmeAttente) {
      setError("Cet animal est encore en délai d'attente viande. Coche la confirmation pour continuer.");
      return;
    }
    setLoading(true); setError(null);
    try {
      await onSubmit({
        animalId: multiSelect ? animalIds[0] ?? "" : animalId,
        animalIds: multiSelect ? animalIds : undefined,
        animalWeights: multiSelect ? Object.fromEntries(animalIds.map((id) => {
          const value = parseFloat(animalWeights[id] ?? "");
          return [id, Number.isFinite(value) ? value : null];
        })) : undefined,
        animalPrices: multiSelect ? Object.fromEntries(animalIds.map((id) => {
          const value = parseFloat(animalPrices[id] ?? "");
          return [id, Number.isFinite(value) ? value : null];
        })) : undefined,
        date, nature: multiSelect ? "VENTE" : nature, categorieSortie, sexeSortie,
        modeVente: nature === "VENTE" ? modeVente : null,
        acheteur: nature === "VENTE" && acheteur ? acheteur : null,
        poidsVifVente: poidsVifVente ? parseFloat(poidsVifVente) : null,
        prixKgVif: prixKgVif ? parseFloat(prixKgVif) : null,
        poidsCarcasse: poidsCarcasse ? parseFloat(poidsCarcasse) : null,
        prixKgCarcasse: prixKgCarcasse ? parseFloat(prixKgCarcasse) : null,
        prixDefinitifHT: nature === "VENTE" && prixDefinitifHT ? Math.round(parseFloat(prixDefinitifHT) * 100) / 100 : null,
        notes: notes || null,
        causeMortalite: nature === "MORT" ? causeMortalite : null,
        confirmeAttente,
      });
    } catch (err) { setError(err instanceof Error ? err.message : "Erreur inattendue"); }
    finally { setLoading(false); }
  }

  async function supprimer() {
    if (!onDelete) return;
    setLoading(true); setError(null);
    try { await onDelete(); }
    catch (err) { setError(err instanceof Error ? err.message : "Erreur inattendue"); }
    finally { setLoading(false); }
  }

  const champ = "w-full min-h-11 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white w-full max-w-lg rounded-t-xl sm:rounded-lg shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 sticky top-0 bg-white z-10">
          <div className="min-w-0"><h3 className="font-semibold text-gray-800">{title}</h3>{animalLabel && <p className="text-xs text-gray-500 truncate">{animalLabel}</p>}</div>
          <div className="flex items-center gap-1">
            {onDelete && <RecordActionsMenu actions={[{
              label: "Supprimer la sortie",
              tone: "danger",
              confirmMessage: "Supprimer cette sortie ? L’animal redeviendra actif.",
              onSelect: supprimer,
            }]} />}
            <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100" aria-label="Fermer"><X size={20} className="text-gray-500" /></button>
          </div>
        </div>
        <form onSubmit={submit} className="p-4 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>}
          {animals && (multiSelect ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-gray-800">Animaux à vendre</span>
                <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-800">
                  {animalIds.length} sélectionné{animalIds.length > 1 ? "s" : ""}
                </span>
              </div>
              <input type="search" aria-label="Rechercher un animal à vendre" placeholder="Rechercher un numéro ou un nom…" value={animalSearch} onChange={(e) => setAnimalSearch(e.target.value)} className={`${champ} mb-2`} />
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2">
                {filteredAnimals.map((animal) => {
                  const selected = animalIds.includes(animal.id);
                  return (
                    <div key={animal.id} className={`rounded-lg border p-2 ${selected ? "border-green-400 bg-green-50" : "border-gray-200"}`}>
                      <label className="flex min-h-11 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => setAnimalIds((current) => toggleAnimalSelection(current, animal.id))}
                          className="h-5 w-5 rounded border-gray-300 text-green-700"
                        />
                        <AnimalOptionLabel animal={animal} />
                      </label>
                    </div>
                  );
                })}
                {!filteredAnimals.length && <p className="p-3 text-sm text-gray-500">Aucun animal trouvé.</p>}
              </div>
              {selectedAnimals.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{selectedAnimals.map(a => <button key={a.id} type="button" aria-label={`Retirer l’animal ${a.nutrav}`} onClick={() => setAnimalIds(current => current.filter(id => id !== a.id))} className="inline-flex items-center gap-1 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-sm text-green-900">{a.nutrav} <X size={12}/></button>)}</div>}
            </div>
          ) : <div><label className="block text-sm font-medium text-gray-700 mb-1">Animal *</label>
            <input type="search" aria-label="Rechercher un animal" placeholder="Numéro ou nom…" value={animalSearch} onChange={(e) => {
              const query = e.target.value;
              setAnimalSearch(query);
              const exact = (animals ?? []).filter(a => a.nutrav.trim() === query.trim());
              setAnimalId(query.trim() && exact.length === 1 ? exact[0].id : "");
            }} className={`${champ} mb-2`} />
            {animalId ? <div className="flex items-center justify-between gap-2 rounded-lg border border-green-300 bg-green-50 p-3 text-green-900">
              {animals.find(a => a.id === animalId) && <AnimalOptionLabel animal={animals.find(a => a.id === animalId)!} />}
              <button type="button" className="text-sm underline" onClick={() => {setAnimalId("");setAnimalSearch("");}}>Modifier</button>
            </div> : <div className="max-h-48 overflow-y-auto rounded-lg border">
              {filteredAnimals.map(a => <button key={a.id} type="button" className="flex min-h-11 w-full items-center border-b px-3 text-left hover:bg-green-50" onClick={() => {setAnimalId(a.id);setAnimalSearch(a.nutrav);}}><AnimalOptionLabel animal={a} /></button>)}
              {!filteredAnimals.length && <p className="p-3 text-sm text-gray-500">Aucun animal trouvé.</p>}
            </div>}
          </div>)}

          {!multiSelect && <div><label className="block text-sm font-medium text-gray-700 mb-1">Nature de la sortie</label><div className="grid grid-cols-2 gap-2">{([['VENTE','Vente'],['MORT','Mort']] as const).map(([value,label]) => <button key={value} type="button" onClick={() => setNature(value)} className={`min-h-12 rounded-lg border text-sm font-medium ${nature === value ? "border-green-600 bg-green-50 text-green-800" : "border-gray-200 text-gray-600"}`}>{label}</button>)}</div></div>}

          {!multiSelect && nature === "VENTE" && <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Catégorie</label><select value={categorieSortie} onChange={(e) => setCategorieSortie(e.target.value as SortieCategorie)} className={champ}>{CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Sexe</label><select value={sexeSortie} onChange={(e) => setSexeSortie(e.target.value)} className={champ}><option value="F">Femelle</option><option value="M">Mâle</option></select></div>
          </div>}

          {!multiSelect && nature === "VENTE" && attenteInfo?.enAttente && <div className="bg-orange-50 border border-orange-300 rounded-lg p-3 text-sm"><div className="flex items-start gap-2 text-orange-800 font-medium"><AlertTriangle size={16} className="shrink-0 mt-0.5" /><span>{attenteInfo.viandeInterdite?"Viande interdite":attenteInfo.viandeInconnue?"Délai viande inconnu : traitement à compléter":attenteInfo.laitInterdit?"Restriction lait":"Délai d’attente en cours"}{attenteInfo.dateFinAttenteViande && ` pour la viande jusqu'au ${new Date(attenteInfo.dateFinAttenteViande).toLocaleDateString("fr-FR")}`}{attenteInfo.medicamentNom && ` (${attenteInfo.medicamentNom})`}.</span></div>{nature === "VENTE" && modeVente === "CARCASSE" && attenteInfo.enAttenteViande && !attenteInfo.viandeInconnue && !attenteInfo.viandeInterdite && <label className="flex items-start gap-2 mt-2 text-orange-900"><input type="checkbox" checked={confirmeAttente} onChange={(e) => setConfirmeAttente(e.target.checked)} className="mt-0.5" /><span className="text-xs">Je confirme être informé du délai et je valide cette sortie.</span></label>}</div>}

          {nature === "VENTE" && <><div><label className="block text-sm font-medium text-gray-700 mb-1">Mode de vente</label><div className="grid grid-cols-2 gap-2">{([['VIF','Vif'],['CARCASSE','Carcasse']] as const).map(([value,label]) => <button key={value} type="button" onClick={() => setModeVente(value)} className={`min-h-12 rounded-lg border text-sm font-medium ${modeVente === value ? "border-green-600 bg-green-50 text-green-800" : "border-gray-200 text-gray-600"}`}>{label}</button>)}</div></div>
            <div className={multiSelect ? "grid grid-cols-1" : "grid grid-cols-2 gap-3"}>{multiSelect
              ? <div><label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="prix-kg-groupe">Prix commun (€/kg, facultatif)</label><input id="prix-kg-groupe" type="number" min="0" step="0.01" value={prixActif} onChange={(e) => modeVente === "VIF" ? setPrixKgVif(e.target.value) : setPrixKgCarcasse(e.target.value)} className={champ + " [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"} /></div>
              : modeVente === "VIF" ? <><div><label className="block text-sm font-medium text-gray-700 mb-1">Poids vif (kg)</label><input type="number" min="0" step="0.1" value={poidsVifVente} onChange={(e) => setPoidsVifVente(e.target.value)} className={champ} /></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Prix / kg vif (€)</label><input type="number" min="0" step="0.01" value={prixKgVif} onChange={(e) => setPrixKgVif(e.target.value)} className={champ + " [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"} /></div></> : <><div><label className="block text-sm font-medium text-gray-700 mb-1">Poids carcasse (kg)</label><input type="number" min="0" step="0.1" value={poidsCarcasse} onChange={(e) => setPoidsCarcasse(e.target.value)} className={champ} /></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Prix / kg carcasse (€)</label><input type="number" min="0" step="0.01" value={prixKgCarcasse} onChange={(e) => setPrixKgCarcasse(e.target.value)} className={champ + " [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"} /></div></>}</div>
          </>}

          {multiSelect && selectedAnimals.length > 0 && (
            <section aria-labelledby="selected-sale-animals" className="space-y-2">
              <h4 id="selected-sale-animals" className="font-semibold text-gray-800">Récapitulatif · {selectedAnimals.length} animal{selectedAnimals.length > 1 ? "x" : ""}</h4>
              <p className="text-xs text-gray-600">Le prix commun s’applique aux prix individuels laissés vides. Les poids et prix peuvent être complétés plus tard.</p>
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full min-w-[330px] table-fixed text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-600"><tr>
                    <th scope="col" className="w-[18%] p-2 text-left">N°</th>
                    <th scope="col" className="w-[27%] p-1 text-right">Poids {modeVente === "VIF" ? "vif" : "carc."} (kg)</th>
                    <th scope="col" className="w-[25%] p-1 text-right">€/kg</th>
                    <th scope="col" className="w-[30%] p-2 text-right">Total HT</th>
                  </tr></thead>
                  <tbody>{selectedAnimals.map(animal => {
                    const total = groupedSaleTotal([animal.id], animalWeights, prixActif, animalPrices);
                    return <tr key={animal.id} className="border-t border-gray-100">
                      <th scope="row" className="p-2 text-left font-semibold">{animal.nutrav}<span className="ml-1 text-[10px] font-normal text-gray-500">{animal.sexbov}</span></th>
                      <td className="p-1"><input aria-label={`Poids de ${animal.nutrav}`} type="number" inputMode="decimal" min="0.1" step="0.1" placeholder="—" value={animalWeights[animal.id] ?? ""} onChange={e => setAnimalWeights(current => ({...current,[animal.id]:e.target.value}))} className="min-h-11 w-full min-w-0 rounded border border-gray-300 px-1 text-right" /></td>
                      <td className="p-1"><input aria-label={`Prix au kilo de ${animal.nutrav}`} type="number" inputMode="decimal" min="0" step="0.01" placeholder={prixActif || "—"} value={animalPrices[animal.id] ?? ""} onChange={e => setAnimalPrices(current => ({...current,[animal.id]:e.target.value}))} className="min-h-11 w-full min-w-0 rounded border border-gray-300 px-1 text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" /></td>
                      <td className="p-2 text-right tabular-nums">{total === null ? "—" : total.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</td>
                    </tr>;
                  })}</tbody>
                  <tfoot className="border-t bg-green-50 font-semibold text-green-900"><tr>
                    <th scope="row" className="p-2 text-left">Total</th>
                    <td className="p-1 text-right tabular-nums">{knownWeightCount ? totalWeight.toLocaleString("fr-FR",{maximumFractionDigits:2})+" kg" : "—"}</td>
                    <td className="p-1 text-right text-xs">{weightedPrice === null ? "—" : weightedPrice.toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                    <td className="p-2 text-right tabular-nums">{montantCalcule === null ? "—" : montantCalcule.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</td>
                  </tr></tfoot>
                </table>
              </div>
              <p className="text-xs text-gray-500">Prix moyen pondéré sur les lignes complètes. {knownWeightCount < animalIds.length ? `${knownWeightCount}/${animalIds.length} poids renseignés. ` : ""}{partialTotal ? "Montant provisoire : certaines données manquent." : ""}</p>
            </section>
          )}

          <div><label className="block text-sm font-medium text-gray-700 mb-1">Date de sortie</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={champ} /></div>
          {nature === "VENTE" && <><div><label className="block text-sm font-medium text-gray-700 mb-1">Marchand</label><MarchandSelect value={acheteur} onChange={setAcheteur} /></div>{!multiSelect && montantCalcule != null && <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm"><span className="text-gray-600">{partialTotal ? "Sous-total des animaux avec poids et prix : " : "Total calculé : "}</span><span className="font-bold text-green-700 text-base">{montantCalcule.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € HT</span></div>}{!multiSelect && <div><label className="block text-sm font-medium text-gray-700 mb-1">Prix définitif HT (€)</label><input type="number" min="0" step="0.01" value={prixDefinitifHT} onChange={(e) => setPrixDefinitifHT(e.target.value)} placeholder={montantCalcule?.toFixed(2) ?? ""} className={champ + " [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"} /></div>}</>}
          {nature === "MORT" && <div>
            <label htmlFor="cause-search" className="block text-sm font-medium text-gray-700 mb-1">Cause de mortalité *</label>
            <input id="cause-search" type="text" autoComplete="off" placeholder="Commencer à écrire une cause…" value={causeSearch}
              onFocus={() => setCauseFocused(true)}
              onChange={e => {setCauseSearch(e.target.value);setCauseFocused(true);setCauseMortalite("");}}
              className={champ} />
            {causeMortalite && <p className="mt-1 text-xs text-green-800">✓ Cause sélectionnée</p>}
            {causeFocused && !causeMortalite && causeSearch.trim() && <div className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-gray-200">
              {availableCauses.filter(c => normalizeCause(CAUSES_MORTALITE_LABELS[c] ?? c) !== "autre" && normalizeCause(CAUSES_MORTALITE_LABELS[c] ?? c).includes(normalizeCause(causeSearch))).map(c => <button key={c} type="button" className="block min-h-11 w-full border-b px-3 text-left text-sm hover:bg-green-50" onClick={() => {setCauseMortalite(c);setCauseSearch(CAUSES_MORTALITE_LABELS[c] ?? c);setCauseFocused(false);}}>{CAUSES_MORTALITE_LABELS[c] ?? c}</button>)}
              {normalizeCause(causeSearch) !== "autre" && !availableCauses.some(c => normalizeCause(CAUSES_MORTALITE_LABELS[c] ?? c) === normalizeCause(causeSearch)) && <button type="button" className="block min-h-11 w-full px-3 text-left text-sm font-semibold text-green-800" onClick={() => {const typed = causeSearch.trim();setCauseOptions(current => [...current,typed]);setCauseMortalite(typed);setCauseSearch(typed);setCauseFocused(false);}}>+ Ajouter « {causeSearch.trim()} »</button>}
            </div>}
          </div>}
          <div><label className="block text-sm font-medium text-gray-700 mb-1">{nature === "MORT" ? "Observations sur cet animal" : "Notes"}</label><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-500" /></div>
          <div className="flex gap-3 pt-2"><button type="button" onClick={onClose} className="min-h-11 flex-1 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium">Annuler</button><button type="submit" disabled={loading} className="min-h-11 flex-1 bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50">{loading ? "Enregistrement…" : submitLabel}</button></div>
        </form>
      </div>
    </div>
  );
}

