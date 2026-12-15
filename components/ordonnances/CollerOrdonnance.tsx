"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import MedicamentPicker from "@/app/sanitaire/nouvel-evenement/MedicamentPicker";
import { cleProduitColle, conditionnementColle, lireOrdonnanceCollee, produitUniqueParNom, type OrdonnanceCollee, type ProduitColle } from "@/lib/ordonnance-collage";
import { useCatalogueOrdonnance } from "./CatalogueOrdonnance";

interface Existante {
  numero: string | null;
  id: string;
  date: string;
  statut: string;
  medicamentId: string | null;
  medicamentNom: string;
  medicaments: { medicamentId: string; nomExtrait: string }[];
}
type Ligne = ProduitColle & { medicamentId: string | null };

const champ = "mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-2 text-base";
const bouton = "min-h-11 rounded-lg bg-green-800 px-3 text-sm font-bold text-white disabled:opacity-50";
const exemple = "ORDO | NUMÉRO | JJ/MM/AAAA | Vétérinaire\nProduit | flacon de 50 ml | 1 | N° de lot | voie";

export default function CollerOrdonnance({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { produits, erreur: erreurCatalogue } = useCatalogueOrdonnance();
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
  const restantes = lignes.filter((l) => !estDejaPresent(l));
  const ids = restantes.map((l) => l.medicamentId);
  const doublon = ids.some((id, i) => id !== null && ids.indexOf(id) !== i);
  const manqueQuantite = restantes.some((l) => !l.quantite);
  const quantitesValides = restantes.every((l) => !l.quantite || (/^[1-9]\d{0,3}$/.test(l.quantite) && l.presentation.trim()));
  const complet = restantes.length > 0 && !doublon && ids.every(Boolean) && quantitesValides && (!manqueQuantite || confirmeIncomplet);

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
      setLignes(lu.produits.map((p) => ({ ...p, medicamentId: produitUniqueParNom(p.nom, produits)?.id ?? null })));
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
    const sélection = restantes.map((l) => ({
      medicamentId: l.medicamentId,
      conditionnement: conditionnementColle(l.presentation, l.quantite),
      numeroLot: l.lot.trim() || null,
      voieExtraite: l.voie.trim() || null,
    }));
    try {
      const res = await fetch(existante ? `/api/ordonnances/${encodeURIComponent(existante.id)}` : "/api/ordonnances", {
        method: existante ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(existante ? {
          ajoutsMedicaments: sélection,
          ordonnanceAttendue: { numero: existante.numero, date: aperçu.date },
        } : {
          numero: aperçu.numero, date: aperçu.date, veterinaireNom: aperçu.veterinaireNom, lignesCatalogue: sélection,
        }),
      });
      const résultat = await res.json();
      if (!res.ok) throw new Error(résultat.error ?? "Enregistrement impossible.");
      const id = existante?.id ?? résultat.id;
      if (!id) throw new Error("Impossible d’ouvrir l’ordonnance après l’enregistrement.");
      onClose();
      router.push(`/ordonnances/${encodeURIComponent(id)}`);
      router.refresh();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally { setBusy(false); }
  }

  return <section aria-label="Coller une ordonnance" className="mb-4 space-y-3 rounded-xl border border-green-200 bg-green-50 p-4">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-bold text-green-950">Coller une ordonnance</h3>
      <button type="button" disabled={busy} onClick={onClose} className="min-h-11 px-2 text-sm text-green-900 underline">Fermer</button>
    </div>
    {!aperçu ? <>
      <label className="block text-sm font-medium">Texte de l’ordonnance
        <textarea rows={7} maxLength={20000} value={texte} onChange={(e) => setTexte(e.target.value)}
          placeholder={exemple} className={`${champ} p-2`} autoComplete="off" spellCheck={false} />
      </label>
      <p className="text-xs text-green-950">Colle le bloc préparé à partir de tes photos. Rien n’est enregistré à cette étape.</p>
      <button type="button" disabled={busy || !produits || !texte.trim()} onClick={() => void analyser()} className={bouton}>
        {busy ? "Vérification…" : "Voir l’aperçu"}
      </button>
    </> : <>
      <p className="text-sm font-bold">N° {aperçu.numero} · {aperçu.date.split("-").reverse().join("/")}{aperçu.veterinaireNom ? ` · ${aperçu.veterinaireNom}` : ""}</p>
      {existante && <p className="text-sm text-green-950">Cette ordonnance existe. Seuls les nouveaux médicaments seront ajoutés.</p>}
      <ol className="space-y-2">
        {lignes.map((l, i) => {
          const présent = estDejaPresent(l);
          return <li key={i} className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-sm font-bold">{l.nom}</p>
            {présent ? <p className="text-sm text-green-800">Déjà présent · inchangé</p> : <>
              <MedicamentPicker medicaments={produits ?? []}
                value={produits?.find((p) => p.id === l.medicamentId) ?? null}
                onChange={(p) => modifier(i, { medicamentId: p?.id ?? null })} />
              {!l.medicamentId && <p className="text-xs text-amber-900">Choisis le produit correspondant dans la pharmacie.</p>}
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
                <input value={l.voie} maxLength={120} className={champ} onChange={(e) => modifier(i, { voie: e.target.value })} />
              </label>
            </>}
          </li>;
        })}
      </ol>
      {doublon && <p role="alert" className="text-sm text-red-800">Un produit apparaît plusieurs fois. Vérifie les correspondances ou les lots : le collage ne fusionne pas ces lignes.</p>}
      {!quantitesValides && <p role="alert" className="text-sm text-red-800">Indique une présentation pour chaque quantité renseignée et utilise une quantité entière positive.</p>}
      {manqueQuantite && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5 shrink-0" checked={confirmeIncomplet} onChange={(e) => setConfirmeIncomplet(e.target.checked)} />
        Laisser les quantités inconnues non renseignées
      </label>}
      {!restantes.length && <p className="text-sm">Tous les produits sont déjà présents.</p>}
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
