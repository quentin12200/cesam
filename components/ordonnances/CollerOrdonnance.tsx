"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withReturnTo } from "@/lib/origin-navigation";
import MedicamentPicker from "@/app/sanitaire/nouvel-evenement/MedicamentPicker";
import { CONSIGNE_PHOTO_ORDONNANCE, FORMAT_ORDONNANCE_COLLEE, cleProduitColle, delaiColleValide, ecrireOrdonnanceCollee, lireOrdonnanceCollee, type OrdonnanceCollee, type ProduitColle } from "@/lib/ordonnance-collage";
import { ageMinimalColle, suggestionNasalgen } from "@/lib/ordonnance-collage-pharmacie";
import { correspondancesPharmacieCollage, normaliserVoiesCollage, siteVoieCollee } from "@/lib/ordonnance-collage-reperes";
import { VOIES_ADMINISTRATION } from "@/lib/medicament-categories";
import { useCatalogueOrdonnance } from "./CatalogueOrdonnance";

interface Existante {
  numero: string | null;
  id: string;
  date: string;
  statut: string;
  veterinaireNom: string | null;
  medicamentId: string | null;
  medicamentNom: string;
  medicaments: { medicamentId: string; nomExtrait: string }[];
}
type Ligne = ProduitColle & { medicamentId: string | null; voieSource: string; aliasConfirme?: boolean; retenirAge?: boolean; }

const champ = "mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base";
const bouton = "min-h-11 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-50";

export default function CollerOrdonnance({ onClose, onCancel, retour }: {
  onClose?: () => void;
  onCancel?: () => void;
  retour?: string | null;
}) {
  const router = useRouter();
  const { produits, erreur: erreurCatalogue } = useCatalogueOrdonnance();
  const [copieFormat, setCopieFormat] = useState<"ok" | "manuel" | null>(null);
  const [texte, setTexte] = useState("");
  const [aperçu, setAperçu] = useState<OrdonnanceCollee | null>(null);
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [existante, setExistante] = useState<Existante | null>(null);
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmeIncomplet, setConfirmeIncomplet] = useState(false);

  const nomsExistants = new Set([existante?.medicamentNom ?? "", ...existante?.medicaments.map((l) => l.nomExtrait) ?? []].map(cleProduitColle));
  const idsExistants = new Set([existante?.medicamentId, ...existante?.medicaments.map((l) => l.medicamentId) ?? []].filter(Boolean));
  const estDejaPresent = (l: Ligne) => Boolean(existante && (idsExistants.has(l.medicamentId) || nomsExistants.has(cleProduitColle(l.nom))));
  const ids = lignes.map((l) => l.medicamentId === "__CREER__" ? `nouveau:${cleProduitColle(l.nom)}` : l.medicamentId);
  const doublon = ids.some((id, i) => id !== null && ids.indexOf(id) !== i);
  const manqueQuantite = lignes.some((l) => !l.quantite);
  const quantitesValides = lignes.every((l) => !l.quantite || (/^[1-9]\d{0,3}$/.test(l.quantite) && l.presentation.trim()));
  const voiesValides = lignes.every((l) => !l.voie || Boolean(normaliserVoiesCollage(l.voie)));
  const delaisValides = lignes.every((l) => [l.viande, l.abats, l.lait].every(delaiColleValide));
  const complet = delaisValides && voiesValides && lignes.length > 0 && !doublon && ids.every(Boolean) && quantitesValides && (!manqueQuantite || confirmeIncomplet);

  async function copierConsigne() {
    try {
      await navigator.clipboard.writeText(CONSIGNE_PHOTO_ORDONNANCE);
      setCopieFormat("ok");
    } catch { setCopieFormat("manuel"); }
  }

  function modifier(i: number, patch: Partial<Ligne>) {
    setConfirmeIncomplet(false);
    setLignes((ls) => ls.map((l, n) => n === i ? { ...l, ...patch } : l));
  }

  async function analyser() {
    if (!produits || busy) return;
    setBusy(true);
    setErreur("");
    try {
      const lu = lireOrdonnanceCollee(texte);
      const réponse = await fetch(`/api/ordonnances/collage?numero=${encodeURIComponent(lu.numero)}`, { cache: "no-store" });
      const données = await réponse.json();
      if (!réponse.ok) throw new Error(données.error ?? "Impossible de vérifier le numéro.");
      const connue = données.existante as Existante | null;
      if (connue && (connue.date.slice(0, 10) !== lu.date || connue.statut === "ARCHIVE")) {
        throw new Error("Ce numéro correspond à une ordonnance archivée ou d’une autre date. Vérifie le document avant de continuer.");
      }
      setLignes(lu.produits.map((p) => {
        const correspondances = correspondancesPharmacieCollage(p.nom, produits);
        const codes = normaliserVoiesCollage(p.voie);
        const site = codes && siteVoieCollee(p.voie);
        return {
          ...p, voieSource: p.voie, voie: codes ?? p.voie,
          ...(site && { precautions: [p.precautions, `Site indiqué : ${site}.`].filter(Boolean).join(" ") }),
          medicamentId: correspondances.length === 1 ? correspondances[0].id : null,
        };
      }));
      setExistante(connue);
      setConfirmeIncomplet(false);
      setAperçu(lu);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Texte non reconnu.");
    } finally { setBusy(false); }
  }

  async function enregistrer() {
    if (!aperçu || !complet || busy) return;
    setBusy(true);
    setErreur("");
    try {
      const res = await fetch("/api/ordonnances/collage", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texte: ecrireOrdonnanceCollee({ ...aperçu, produits: lignes }),
          choix: lignes.map((l) => l.medicamentId),
          agesRetenus: lignes.map((l) => l.retenirAge === true && Boolean(ageMinimalColle(l.precautions))),
          aliasConfirmes: lignes.map((l) => l.aliasConfirme === true),
          laisserQuantitesVides: confirmeIncomplet,
          existanteId: existante?.id ?? null,
        }),
      });
      const résultat = await res.json();
      if (!res.ok) throw new Error(résultat.error ?? "Enregistrement impossible.");
      const id = existante?.id ?? résultat.id;
      if (!id) throw new Error("Impossible d’ouvrir l’ordonnance après l’enregistrement.");
      onClose?.();
      const cible = `/ordonnances/${encodeURIComponent(id)}`;
      if (onCancel) router.replace(retour ? withReturnTo(cible, retour) : cible);
      else router.push(cible);
      router.refresh();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally { setBusy(false); }
  }

  return <section aria-label="Coller une ordonnance" className="mb-4 space-y-3 rounded-xl border border-green-200 bg-green-50 p-4">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-bold text-green-950">Coller une ordonnance</h3>
      <button type="button" disabled={busy} onClick={onCancel ?? onClose} className="min-h-11 px-2 text-sm text-green-900 underline">Fermer</button>
    </div>
    {!aperçu ? <>
      <label className="block text-sm font-medium">Texte de l’ordonnance
        <textarea rows={7} maxLength={20000} value={texte} onChange={(e) => setTexte(e.target.value)}
          placeholder={FORMAT_ORDONNANCE_COLLEE} className={`${champ} p-2`} autoComplete="off" spellCheck={false} />
      </label>
      <p className="text-xs text-green-950">Colle le bloc préparé à partir de tes photos. Rien n’est enregistré à cette étape.</p>
      <button type="button" className="min-h-11 rounded-lg border border-green-800 px-3 text-sm font-bold text-green-950"
        onClick={() => void copierConsigne()}>Copier la consigne pour la photo</button>
      {copieFormat === "ok" && <p role="status" className="text-sm">Consigne copiée. Colle-la dans le chat avec les photos.</p>}
      {copieFormat === "manuel" && <label className="block text-sm">Sélectionne et copie la consigne
        <textarea readOnly value={CONSIGNE_PHOTO_ORDONNANCE} rows={7} className={`${champ} p-2`} onFocus={(e) => e.currentTarget.select()} />
      </label>}
      <button type="button" disabled={busy || !produits || !texte.trim()} onClick={() => void analyser()} className={bouton}>
        {busy ? "Vérification…" : "Voir l’aperçu"}
      </button>
    </> : <>
      <div>
        <p className="text-sm font-bold">N° {aperçu.numero} · {aperçu.date.split("-").reverse().join("/")}</p>
        <p className="text-sm text-gray-700">{[aperçu.veterinaireNom, aperçu.veterinaireContact].filter(Boolean).join(" · ")}</p>
      </div>
      {existante && <p className="text-sm text-green-950">Cette ordonnance existe. Les champs renseignés sont conservés ; seules les données manquantes sont complétées.</p>}
      {existante?.veterinaireNom && cleProduitColle(existante.veterinaireNom) !== cleProduitColle(aperçu.veterinaireNom)
        && <p className="text-sm text-amber-900">Prescripteur déjà enregistré : {existante.veterinaireNom}. Il sera conservé.</p>}
      <ol className="space-y-2">
        {lignes.map((l, i) => {
          const présent = estDejaPresent(l);
          const choixPharmacie = correspondancesPharmacieCollage(l.nom, produits ?? []);
          const suggestion = !choixPharmacie.length ? suggestionNasalgen(l.nom, produits ?? []) : null;
          const age = ageMinimalColle(l.precautions);
          const fiche = produits?.find(p => p.id === l.medicamentId);
          const codesVoie = normaliserVoiesCollage(l.voie);
          const voieNonIdentifiee = Boolean(l.voie && !codesVoie);
          const plusieursVoies = Boolean(codesVoie?.includes(" / "));
          return <li key={i} className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-sm font-bold">{l.nom}</p>
            {présent && <p className="text-sm text-green-800">Déjà présent · on conserve les champs renseignés</p>}
            {suggestion && !l.medicamentId && <button type="button" className={`${bouton} w-full sm:w-auto`}
              onClick={() => modifier(i, { medicamentId: suggestion.id, aliasConfirme: true, retenirAge: false })}>
              Relier à {suggestion.nom}
            </button>}
            {fiche && <p className="text-sm font-semibold text-green-900">Fiche sélectionnée : {fiche.nom}</p>}
            {l.medicamentId === "__CREER__" && <div className="flex items-center justify-between gap-2 rounded border border-amber-300 p-2 text-sm">
              <span>Créer une fiche provisoire : {l.nom}</span>
              <button type="button" className="min-h-11 underline" onClick={() => modifier(i, { medicamentId: null })}>Changer</button>
            </div>}
            {l.medicamentId !== "__CREER__" && <details open={!suggestion && !fiche || undefined}>
              <summary className="cursor-pointer py-2 text-sm text-green-900 underline">{fiche ? "Changer la fiche" : "Chercher dans Pharmacie"}</summary>
              <MedicamentPicker medicaments={produits ?? []}
                value={fiche ?? null}
                onChange={(p) => modifier(i, { medicamentId: p?.id ?? null, aliasConfirme: false, retenirAge: false })} />
            </details>}
              {l.aliasConfirme && <p className="text-sm text-green-900">Ce rapprochement de nom sera mémorisé pour les prochains collages.</p>}
              {age && fiche && !fiche.temporaire && <label className="flex min-h-11 items-center gap-2 rounded border border-green-200 p-2 text-sm">
                <input type="checkbox" className="h-5 w-5 shrink-0" checked={Boolean(l.retenirAge)}
                  onChange={(e) => modifier(i, { retenirAge: e.target.checked })} />
                Retenir dans la fiche Pharmacie : âge minimal · {age}. Le lien vers l’ordonnance sera conservé.
              </label>}
              {!l.medicamentId && !suggestion && <>
                <p className="text-xs text-amber-900">Choisis le produit dans la Pharmacie ou crée une fiche à vérifier.</p>
                {choixPharmacie.length ? <div className="flex flex-wrap gap-2">
                  {choixPharmacie.map((p) => <button key={p.id} type="button"
                    className="min-h-11 rounded-lg border px-3 text-sm font-semibold text-green-900"
                    onClick={() => modifier(i, { medicamentId: p.id })}>{p.nom}</button>)}
                </div> : !suggestion && <button type="button" className="min-h-11 rounded-lg border px-3 text-sm font-semibold text-green-900"
                  onClick={() => modifier(i, { medicamentId: "__CREER__" })}>Créer la fiche provisoire</button>}
              </>}
              <dl className="grid gap-x-3 gap-y-1 rounded-lg bg-stone-50 p-2 text-sm sm:grid-cols-2">
                <div><dt className="inline font-semibold">Quantité délivrée : </dt><dd className="inline">{l.quantite && l.presentation ? `${l.quantite} × ${l.presentation}` : "Non indiquée"}</dd></div>
                <div><dt className="inline font-semibold">Dose : </dt><dd className="inline">{l.dosePrescrite || "Non indiquée"}{codesVoie ? ` · ${codesVoie === "NASALE" ? "Nasale" : codesVoie}` : ""}</dd></div>
                {age && <div><dt className="inline font-semibold">Âge indiqué : </dt><dd className="inline">{age}</dd></div>}
                {l.rythme && <div><dt className="inline font-semibold">Rythme : </dt><dd className="inline">{l.rythme}</dd></div>}
                <div><dt className="inline font-semibold">Attente : </dt><dd className="inline">
                  {l.viande && l.viande === l.abats ? `Viande/abats ${l.viande} j` : `Viande ${l.viande ? l.viande + " j" : "?"} · Abats ${l.abats ? l.abats + " j" : "?"}`}
                  {" · "}Lait {l.lait ? l.lait + " j" : "?"}
                </dd></div>
              </dl>
              <details className="rounded border border-gray-200 px-2 py-1" open={voieNonIdentifiee || undefined}>
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Voir ou corriger les champs</summary>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-sm">Présentation
                  <input value={l.presentation} maxLength={160} className={champ} onChange={(e) => modifier(i, { presentation: e.target.value })} />
                </label>
                <label className="text-sm">Quantité délivrée
                  <input value={l.quantite} inputMode="numeric" maxLength={4} placeholder="À vérifier"
                    className={champ} onChange={(e) => modifier(i, { quantite: e.target.value.trim() })} />
                </label>
                <label className="text-sm">N° de lot
                  <input value={l.lot} maxLength={80} className={champ} onChange={(e) => modifier(i, { lot: e.target.value })} />
                </label>
              </div>
              <label className="block text-sm">Voie indiquée sur l’ordonnance
                <select value={voieNonIdentifiee ? "__VERIFIER__" : codesVoie ?? ""} className={champ}
                  onChange={(e) => modifier(i, { voie: e.target.value })}>
                  <option value="">Non renseignée</option>
                  {voieNonIdentifiee && <option value="__VERIFIER__" disabled>À vérifier</option>}
                  {plusieursVoies && <option value={codesVoie!}>{codesVoie} (plusieurs voies indiquées)</option>}
                  {VOIES_ADMINISTRATION.map(({ code, label }) => <option key={code} value={code}>{code} · {label}</option>)}
                </select>
              </label>
              {l.voieSource && (voieNonIdentifiee || plusieursVoies || siteVoieCollee(l.voieSource)) && <p className="text-xs text-gray-600">Lu : {l.voieSource}</p>}

                <label className="block text-sm">Dose prescrite
                  <input value={l.dosePrescrite ?? ""} maxLength={900} className={champ} onChange={(e) => modifier(i, { dosePrescrite: e.target.value })} />
                </label>
                <label className="mt-2 block text-sm">Fréquence, durée ou rappel
                  <input placeholder="Non indiqué" value={l.rythme ?? ""} maxLength={900} className={champ} onChange={(e) => modifier(i, { rythme: e.target.value })} />
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {([["viande", "Viande"], ["abats", "Abats"], ["lait", "Lait"]] as const).map(([k, label]) => <label key={k} className="text-xs">
                    {label} (jours)
                    <input value={l[k] ?? ""} maxLength={4} inputMode="numeric" placeholder="?"
                      className={champ} onChange={(e) => modifier(i, { [k]: e.target.value })} />
                  </label>)}
                </div>
                <label className="mt-2 block text-sm">Précautions
                  <textarea rows={3} value={l.precautions ?? ""} maxLength={900} className={`${champ} py-2`} onChange={(e) => modifier(i, { precautions: e.target.value, retenirAge: false })} />
                </label>
              </details>
          </li>;
        })}
      </ol>
      {lignes.some(l => [l.viande, l.abats, l.lait].some(d => !d)) && <p className="text-sm text-amber-900">Délai « ? » : non renseigné, pas zéro jour.</p>}
      {!delaisValides && <p role="alert" className="text-sm text-red-800">Saisis les délais en jours entiers. Pour une autre unité, copie le délai exact dans Précautions et laisse la case en jours vide.</p>}
      {doublon && <p role="alert" className="text-sm text-red-800">Un produit apparaît plusieurs fois. Vérifie les correspondances ou les lots : le collage ne fusionne pas ces lignes.</p>}
      {!voiesValides && <p role="alert" className="text-sm text-red-800">Vérifie les voies non reconnues ou laisse-les non renseignées.</p>}
      {!quantitesValides && <p role="alert" className="text-sm text-red-800">Indique une présentation pour chaque quantité renseignée et utilise une quantité entière positive.</p>}
      {manqueQuantite && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5 shrink-0" checked={confirmeIncomplet} onChange={(e) => setConfirmeIncomplet(e.target.checked)} />
        Laisser les quantités inconnues non renseignées
      </label>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void enregistrer()} disabled={!complet || busy} className={bouton}>
          {busy ? "Enregistrement…" : existante ? "Compléter l’ordonnance" : "Enregistrer l’ordonnance"}
        </button>
        <button type="button" disabled={busy} onClick={() => { setAperçu(null); setErreur(""); }} className="min-h-11 px-2 text-sm underline">Modifier le texte</button>
      </div>
    </>}
    {(erreur || erreurCatalogue) && <p role="alert" className="text-sm font-medium text-red-800">{erreur || erreurCatalogue}</p>}
  </section>;
}
