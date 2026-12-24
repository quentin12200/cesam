"use client";

import Link from "next/link";
import { useState } from "react";

type Apercu = {
  aAjouter: number;
  meresACreer: number;
  livre?: { identites: number; dejaPresents: number; autresCandidats: number; ecarts: number; erreurs: number } | null;
  exemplesMeres?: { national: string; travail: string; nom: string | null; naissance: string }[];
  aVerifier: number;
  dejaPresents: number;
  horsPeriode: number;
  doublons: number;
  erreurs: { ligne: number; motif: string }[];
  empreinte: string;
  exemples: { mere: string; date: string; source: string; veaux: number }[];
  ecarts: { mere: string; date: string; motif: string }[];
};

function dateFr(iso: string) {
  return iso.split("-").reverse().join("/");
}

export default function ImportSynelPage() {
  const [csv, setCsv] = useState("");
  const [livreCsv, setLivreCsv] = useState("");
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [ajoutes, setAjoutes] = useState<{ ajoutes: number; meresCreees: number } | null>(null);
  const [inclureArchives, setInclureArchives] = useState(false);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [sauvegarde, setSauvegarde] = useState<string | null>(null);

  async function telechargerSauvegarde() {
    setOccupe(true);
    setErreur("");
    setSauvegarde(null);
    try {
      const response = await fetch("/api/velages/import-synel", { cache: "no-store" });
      if (!response.ok) throw new Error("Impossible de sauvegarder les fiches. Aucun import effectué.");
      const blob = await response.blob();
      const copie = JSON.parse(await blob.text());
      if (copie.format !== "cesam-synel-sauvegarde-v1" || !/^[a-f0-9]{64}$/.test(copie.empreinte) ||
          !["animaux", "velages", "veauxVelage"].every(cle => Array.isArray(copie.donnees?.[cle]) && copie.donnees[cle].length === copie.effectifs?.[cle])) {
        throw new Error("Copie incomplète. Aucun import effectué.");
      }
      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = `cesam-sauvegarde-synel-${copie.date.slice(0, 10)}.json`;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setSauvegarde(copie.empreinte);
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Sauvegarde indisponible.");
    } finally { setOccupe(false); }
  }

  function changerReleve(value: string) {
    setCsv(value);
    setApercu(null);
    setAjoutes(null);
    setErreur("");
  }

  function changerLivre(value: string) {
    setLivreCsv(value);
    setApercu(null);
    setAjoutes(null);
    setErreur("");
  }

  async function envoyer(mode: "apercu" | "import") {
    setOccupe(true);
    setErreur("");
    setAjoutes(null);
    if (mode === "apercu") { setApercu(null); setSauvegarde(null); }
    try {
      const response = await fetch("/api/velages/import-synel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ csv, livreCsv, mode, empreinte: apercu?.empreinte, inclureArchives, sauvegarde }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible de traiter le relevé.");
      if (mode === "apercu") setApercu(result);
      else {
        setAjoutes(result);
        setApercu(null);
      }
    } catch (error) {
      setApercu(null);
      setErreur(error instanceof Error ? error.message : "Impossible de traiter le relevé.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-5 pb-24">
      <Link href="/config/coulisses" className="inline-flex min-h-11 items-center text-sm font-bold text-emerald-800">
        ← Les Coulisses
      </Link>
      <header>
        <h1 className="text-2xl font-black">Importer l’historique Synel</h1>
        <p className="mt-1 text-sm text-slate-700">Reprise des vêlages d’avant le 1er mai 2026. Si un veau a déjà une fiche, sa date de naissance fait foi.</p>
      </header>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className="block text-sm font-semibold">
          Fichier CSV Synel préparé
          <input type="file" accept=".csv,text/csv" disabled={occupe}
            className="mt-1 block max-w-full rounded-lg border p-2 text-sm"
            onChange={async event => {
              const fichier = event.target.files?.[0];
              if (!fichier) return;
              try {
                if (fichier.size > 500_000) throw new Error("Le relevé est trop volumineux.");
                changerReleve(await fichier.text());
              } catch (error) {
                changerReleve("");
                setErreur(error instanceof Error ? error.message : "Fichier illisible.");
              }
            }} />
        </label>
        <label className="block text-sm font-semibold">
          Ou coller le relevé
          <textarea value={csv} disabled={occupe} onChange={event => changerReleve(event.target.value)} rows={4}
            placeholder="mere;date;veau;nom;sexe" spellCheck={false}
            className="mt-1 w-full rounded-lg border p-2 font-mono text-sm" />
        </label>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
          <label className="block text-sm font-semibold">Livre des Bovins (identités CSV)
            <input type="file" accept=".csv,text/csv" disabled={occupe}
              className="mt-1 block max-w-full rounded-lg border p-2 text-sm"
              onChange={async event => {
                const f = event.target.files?.[0];
                if (!f) return;
                try {
                  if (f.size > 300_000) throw new Error("Le Livre est trop volumineux.");
                  changerLivre(await f.text());
                } catch (error) {
                  changerLivre("");
                  setErreur(error instanceof Error ? error.message : "Livre illisible.");
                }
              }} />
          </label>
          <label className="block text-sm font-semibold">Ou coller le Livre
            <textarea value={livreCsv} disabled={occupe} onChange={event => changerLivre(event.target.value)} rows={2}
              placeholder="numero_national;numero_travail;nom;sexe;date_naissance_synel;…" spellCheck={false}
              className="mt-1 w-full rounded-lg border p-2 font-mono text-sm" />
          </label>
          <p className="text-xs text-slate-600">Source séparée pour les dates de naissance et les sorties. Les fiches existantes ne sont pas modifiées.</p>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input type="checkbox" checked={inclureArchives} disabled={occupe}
            onChange={event => {
              setInclureArchives(event.target.checked);
              setApercu(null);
              setAjoutes(null);
              setErreur("");
            }} />
          <span>
            <strong>Créer les fiches mères archivées</strong>
            <span className="block text-slate-600">Uniquement si le Livre des Bovins confirme son identité, sa naissance et sa sortie, sans numéro de travail en conflit.</span>
          </span>
        </label>
        <button type="button" onClick={() => envoyer("apercu")} disabled={occupe || !csv.trim() || (inclureArchives && !livreCsv.trim())}
          className="min-h-11 rounded-lg bg-emerald-800 px-4 font-bold text-white disabled:opacity-50">
          Voir l’aperçu
        </button>
      </section>
      {occupe && <p role="status">Rapprochement en cours…</p>}
      {erreur && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-900">{erreur}</p>}
      {ajoutes !== null && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-900">
        {ajoutes.ajoutes} vêlage(s) ajouté(s) dans les fiches des mères.
        {ajoutes.meresCreees > 0 && ` ${ajoutes.meresCreees} fiche(s) mère archivée(s) créée(s).`}
      </p>}
      {apercu && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-bold">Résultat du rapprochement</h2>
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            <p><strong>{apercu.aAjouter}</strong> à ajouter</p>
            <p><strong>{apercu.dejaPresents}</strong> déjà présents</p>
            <p><strong>{apercu.aVerifier}</strong> en écart</p>
          </div>
          <p className="text-sm text-slate-700">
            {apercu.horsPeriode} ligne(s) hors période · {apercu.doublons} doublon(s) dans le fichier · {apercu.erreurs.length} ligne(s) illisible(s)
          </p>
          {inclureArchives && <p className="text-sm font-bold">{apercu.meresACreer} fiche(s) mère archivée(s) à créer</p>}
          {apercu.livre && (
            <div className="rounded-lg border border-slate-200 p-3 text-sm">
              <strong>Livre des Bovins : aperçu des identités</strong>
              <p>{apercu.livre.identites} identités documentées · {apercu.livre.dejaPresents} déjà recensées · {apercu.livre.ecarts} cas à écarter ou vérifier · {apercu.livre.erreurs} lignes de source illisibles</p>
              <p>{apercu.livre.autresCandidats} autres fiches archivables à étudier séparément ; aucune autre fiche n’est créée par cet import de vêlages.</p>
            </div>
          )}
          {!!apercu.exemplesMeres?.length && <ul aria-label="Exemples de mères archivées" className="divide-y text-sm">
            {apercu.exemplesMeres.map(m => <li className="py-2" key={m.national}>{m.travail} {m.nom ?? ""} · {m.national} · née le {dateFr(m.naissance)}</li>)}
          </ul>}
          {apercu.exemples.length > 0 && (
            <ul className="divide-y text-sm" aria-label="Exemples de vêlages proposés">
              {apercu.exemples.map(exemple => <li className="py-2" key={exemple.mere + exemple.date}>
                <strong>{exemple.mere}</strong> · {dateFr(exemple.date)} · {exemple.veaux} veau(x) · Date {exemple.source}
              </li>)}
            </ul>
          )}
          {(apercu.ecarts.length > 0 || apercu.erreurs.length > 0) && (
            <details className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
              <summary className="cursor-pointer font-semibold">Voir les écarts et lignes illisibles</summary>
              <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">
                {apercu.ecarts.map(ecart => <li key={ecart.mere + ecart.date}>
                  {ecart.mere} · {dateFr(ecart.date)} · {ecart.motif}
                </li>)}
                {apercu.erreurs.map(ecart => <li key={ecart.ligne}>Ligne {ecart.ligne} · {ecart.motif}</li>)}
              </ul>
            </details>
          )}
          {apercu.aAjouter > 0 && (
            <div className="space-y-2 rounded-lg border border-slate-200 p-3">
              <p className="text-sm">Avant l’import, conserve une copie des fiches animales, des vêlages et des veaux liés. Ce fichier ne contient pas les autres données de Césame.</p>
              <button type="button" onClick={telechargerSauvegarde} disabled={occupe}
                className="min-h-11 rounded-lg border border-emerald-800 px-4 font-bold text-emerald-800 disabled:opacity-50">
                Télécharger la sauvegarde
              </button>
              {sauvegarde && <p role="status" className="text-sm text-emerald-800">Copie préparée. Vérifie que le fichier est bien enregistré avant de poursuivre.</p>}
              <button type="button" onClick={() => envoyer("import")} disabled={occupe || !sauvegarde}
                className="min-h-11 rounded-lg bg-emerald-800 px-4 font-bold text-white disabled:opacity-50">
                Ajouter {apercu.aAjouter} vêlage(s)
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
