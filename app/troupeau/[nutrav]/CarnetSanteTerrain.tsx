"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, HeartPulse, Plus } from "lucide-react";
import { echeanceTerrainVisible, lireDecisionsVaccinalesTerrain, terrainVaccinDecisionsStorageKey } from "@/lib/terrain-vaccine-decisions";
import { nomVaccinComparable } from "@/lib/vaccine-history";
import { stadeVaccinCarnet } from "@/lib/carnet-sante-terrain";
import type { LigneHistoriqueVaccinalSante } from "@/lib/vaccine-health-history";
import { getSuiviTraitement, type EvenementRow, type TraitementRow } from "./EvenementsSection";

export type OperationCarnet = {
  key: string; product: string; medId: string | null; protocoleId: string | null; stage: string | null; date: Date;
  status: "EN_RETARD" | "A_FAIRE" | "BIENTOT" | "PREVU"; href: string | null;
};
export type VaccinCarnet = LigneHistoriqueVaccinalSante & {
  medId: string | null; protocoleId: string | null; typeInjection: string | null;
};
type Ligne = {
  key: string; name: string; date: Date; kind: "vaccins" | "traitements" | "evenements"; stage?: string | null;
  detail?: string | null; warnings?: readonly (string | null)[]; openHref?: string | null;
};

const courte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short" });
const mois = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "long", year: "numeric" });
const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit" });
const jourCle = (date: Date) => date.toISOString().slice(0, 10);
const libelles = { vaccins: "Vaccination", traitements: "Traitement", evenements: "Événement" };
const couleurs = { vaccins: "bg-sky-100 text-sky-950", traitements: "bg-amber-100 text-amber-950", evenements: "bg-slate-100 text-slate-800" };
const etats = { EN_RETARD: "Priorité · En retard", A_FAIRE: "À faire", BIENTOT: "Bientôt", PREVU: "Prévu" };
const onglets = [["tout","Tout"], ["vaccins","Vaccins"], ["traitements","Traitements"], ["evenements","Événements"]] as const;
type Filtre = (typeof onglets)[number][0];
const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");

function extraireLignes(vaccins: VaccinCarnet[], evenements: EvenementRow[], orphelins: TraitementRow[], affichage: string): Ligne[] {
  const tousTraitements = [...orphelins, ...evenements.flatMap((e) => e.traitements)];
  const rattaches = new Set<string>();
  const lignes: Ligne[] = vaccins.map((v, i) => {
    const t = v.sourceType === "TRAITEMENT"
      ? tousTraitements.find((c) => c.id === v.sourceId)
      : (() => {
          const candidats = v.medId ? tousTraitements.filter((c) => c.medicamentId === v.medId && c.statut !== "ANNULE" && jourCle(new Date(c.dateDebut)) === jourCle(v.date)) : [];
          return candidats.length === 1 ? candidats[0] : undefined;
        })();
    if (t) rattaches.add(t.id);
    return {
      key: "vaccin-" + (v.sourceId ?? i), kind: "vaccins", name: v.medicament, date: v.date,
      stage: stadeVaccinCarnet(v.etape, v.typeInjection),
      detail: [v.voie, v.dose != null ? String(v.dose).replace(".", ",") + (v.unite ? " " + v.unite : "") : null].filter(Boolean).join(" · ") || null,
      warnings: t ? getSuiviTraitement(t, affichage).warnings : [],
      openHref: t ? "#traitement-" + t.id : null,
    };
  });

  for (const t of tousTraitements.filter((t) => !rattaches.has(t.id))) {
    const suivi = getSuiviTraitement(t, affichage);
    lignes.push({
      key: "soin-" + t.id, kind: "traitements", name: t.medicamentNom, date: suivi.dateDebut,
      stage: t.statut === "ANNULE" ? "Annulé" : suivi.enCours ? "En cours" : null,
      detail: t.motif, warnings: suivi.warnings, openHref: "#traitement-" + t.id,
    });
  }

  for (const e of evenements) {
    // Une ligne technique créée par la saisie ne fait pas un deuxième acte. Garder les observations distinctes.
    const simple = /^(traitement|vaccination)$/i.test(e.type.trim()) && e.traitements.length > 0
      && !e.description && !e.photos && !e.reponses.length && e.temperature == null
      && e.symptomes.every((s) => normalize(s.libelle.trim()) === normalize(e.type.trim()) && !s.typeEvenementId);
    if (simple) continue;
    const planifie = !e.resolu && (e.categorie === "ACTION_ECHO" || (e.categorie === "REPRODUCTION" && /à prévoir|à revérifier/i.test(e.type)));
    if (planifie) continue; // Reste disponible dans le détail des dossiers, pas comme acte effectué.
    lignes.push({ key: "evt-" + e.id, kind: "evenements", name: e.type, date: e.date, detail: e.description, openHref: "#evenement-" + e.id });
  }
  return lignes.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export default function CarnetSanteTerrain({ nutrav, operations, vaccins, evenements, traitementsOrphelins, affichage, traitementHref, soinHref, incertain, mhe, children }: {
  nutrav: string; operations: OperationCarnet[]; vaccins: VaccinCarnet[]; evenements: EvenementRow[]; traitementsOrphelins: TraitementRow[];
  affichage: string; traitementHref: string | null; soinHref: string | null; incertain: boolean;
  mhe: { vendable: boolean; reason: string }; children: ReactNode;
}) {
  const [decisions, setDecisions] = useState<Record<string, unknown> | null>(null);
  const [filtre, setFiltre] = useState<Filtre>("tout");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const refresh = () => setDecisions(lireDecisionsVaccinalesTerrain());
    const stockage = (event: StorageEvent) => { if (event.key === null || event.key === terrainVaccinDecisionsStorageKey) refresh(); };
    function ouvrirDepuisLien() {
      const hash = window.location.hash;
      if (hash === "#vaccins-faits") {
        setFiltre("vaccins");
        document.getElementById("vaccins-faits")?.scrollIntoView({ block: "start" });
      }
      if (hash === "#soins" || hash.startsWith("#evenement-") || hash.startsWith("#traitement-")) {
        const archive = document.getElementById("soins");
        if (archive instanceof HTMLDetailsElement) archive.open = true;
        const cible = document.getElementById(hash.slice(1));
        for (let section = cible?.closest("details"); section; section = section.parentElement?.closest("details") ?? null) section.open = true;
        (cible ?? archive)?.scrollIntoView({ block: "start" });
      }
    }
    refresh(); ouvrirDepuisLien();
    window.addEventListener("hashchange", ouvrirDepuisLien);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", stockage);
    return () => {
      window.removeEventListener("hashchange", ouvrirDepuisLien);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", stockage);
    };
  }, []);
  const lignes = useMemo(() => extraireLignes(vaccins, evenements, traitementsOrphelins, affichage), [vaccins, evenements, traitementsOrphelins, affichage]);
  const recherche = normalize(query.trim());
  const visibles = lignes.filter((l) => (filtre === "tout" || l.kind === filtre) &&
    (!recherche || normalize([l.name, l.stage, libelles[l.kind], l.detail].filter(Boolean).join(" ")).includes(recherche)));
  const groupes = new Map<string, Ligne[]>();
  for (const l of visibles) {
    const cle = mois.format(l.date);
    const groupe = groupes.get(cle);
    if (groupe) groupe.push(l); else groupes.set(cle, [l]);
  }
  const calendrier = decisions ? operations.filter((o) => echeanceTerrainVisible(decisions, o.key)) : [];
  const [premiere, ...suite] = calendrier;
  const precedente = premiere?.stage === "Rappel" && premiere.protocoleId && premiere.medId
    ? vaccins.find((v) => v.medId === premiere.medId && v.protocoleId === premiere.protocoleId &&
      nomVaccinComparable(v.medicament) === nomVaccinComparable(premiere.product) && stadeVaccinCarnet(v.etape, v.typeInjection) === "Primo")
    : null;
  const prioritaire = premiere?.status === "EN_RETARD" || premiere?.status === "A_FAIRE";

  function ligneAction(o: OperationCarnet) {
    const saisis = o.status === "EN_RETARD" || o.status === "A_FAIRE";
    return <li key={o.key} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2">
      <div className="min-w-0">
        <p className="break-words text-sm font-bold text-emerald-950">{o.product}</p>
        <p className="text-sm text-slate-700">{o.stage ? o.stage + " · " : ""}{etats[o.status]} · {courte.format(o.date)}</p>
      </div>
      {o.href && <Link href={o.href} aria-label={"Saisir le vaccin : " + o.product} className="inline-flex min-h-11 items-center rounded-lg border border-emerald-200 px-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50">{saisis ? "Saisir" : "Ouvrir la saisie"}</Link>}
    </li>;
  }

  return <section aria-labelledby="titre-carnet" className="rounded-2xl bg-[#edf4ee] p-3 sm:p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div>
        <p className="text-xs font-bold tracking-widest text-emerald-800 uppercase">Santé · {nutrav}</p>
        <h3 id="titre-carnet" className="mt-1 text-[1.8rem] leading-tight font-bold tracking-tight text-emerald-950 sm:text-4xl">Carnet de soins</h3>
      </div>
      {soinHref && <Link href={soinHref} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 text-sm font-bold text-emerald-950 hover:bg-emerald-50"><Plus size={16} aria-hidden="true" /> Noter un événement</Link>}
    </div>

    <div className="grid items-start gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section id="vaccins-a-faire" aria-labelledby="titre-carnet-actions" className="min-w-0 scroll-mt-24 rounded-2xl border border-emerald-100 bg-white p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 id="titre-carnet-actions" className="text-xl font-bold tracking-tight text-emerald-950">À faire</h4>
          {traitementHref && <Link href={traitementHref} className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-emerald-900 underline underline-offset-2">+ Traitement</Link>}
        </div>
        {premiere ? <article className="mt-2 rounded-xl bg-[#123d32] p-3.5 text-white sm:p-4">
          <p className={premiere.status === "EN_RETARD" ? "text-sm font-bold text-amber-200" : "text-sm font-semibold text-emerald-100"}>{etats[premiere.status]}</p>
          <h5 className="mt-1 break-words text-xl font-bold tracking-tight">{premiere.product}</h5>
          <p className="text-sm text-emerald-100">Vaccination{premiere.stage && <> · <span className="font-semibold text-lime-200">{premiere.stage}</span></>}</p>
          {precedente && <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="border-t-2 border-emerald-300/70 pt-1"><strong className="block">Primo</strong>{courte.format(precedente.date)}</div>
            <div className="border-t-2 border-lime-300 pt-1"><strong className="block">Rappel</strong><span className="text-lime-200">À saisir</span></div>
          </div>}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-emerald-50"><time dateTime={jourCle(premiere.date)}>{prioritaire ? "Échéance : " : "Dès le "}{courte.format(premiere.date)}</time></p>
            {premiere.href ? <Link href={premiere.href} aria-label={"Saisir le vaccin : " + premiere.product} className="inline-flex min-h-11 items-center rounded-lg bg-lime-200 px-3 text-sm font-bold text-emerald-950 hover:bg-lime-100">{prioritaire ? "Saisir le vaccin" : "Ouvrir la saisie"}</Link> : <Link href="/sanitaire/vaccins" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-50 underline">Ouvrir le tableau</Link>}
          </div>
        </article> : <p className="mt-2 text-sm text-slate-700">-</p>}
        {suite.length > 0 && <ul className="mt-2 divide-y divide-emerald-100">{suite.slice(0, 2).map(ligneAction)}</ul>}
        {suite.length > 2 && <details className="mt-1">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-emerald-900">Voir les autres échéances ({suite.length - 2})</summary>
          <ul className="divide-y divide-emerald-100">{suite.slice(2).map(ligneAction)}</ul>
        </details>}
        {incertain && <p className="mt-3 rounded-lg bg-amber-50 px-2 py-1 text-sm text-amber-950">Planning vaccinal à vérifier</p>}
        <Link href="/sanitaire/vaccins" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-900 underline underline-offset-2">Tableau vaccinal du troupeau</Link>
        <details className="border-t border-emerald-100 text-sm text-slate-700">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Statut MHE calculé</summary>
          <p>{mhe.vendable ? "Protocole MHE complet" : mhe.reason}</p>
        </details>
      </section>

      <section id="vaccins-faits" aria-labelledby="titre-carnet-historique" className="min-w-0 scroll-mt-24 rounded-2xl border border-emerald-100 bg-white p-3 sm:p-4">
        <h4 id="titre-carnet-historique" className="flex items-center gap-2 text-xl font-bold tracking-tight text-emerald-950"><HeartPulse size={17} aria-hidden="true" /> Historique des soins</h4>
        <div role="group" aria-label="Filtrer l’historique" className="mt-3 flex flex-wrap gap-1.5">
          {onglets.map(([id, label]) => <button key={id} type="button" aria-pressed={id === filtre}
            onClick={() => setFiltre(id)} className={"min-h-11 rounded-lg border px-2.5 text-sm font-semibold " + (id === filtre ? "border-emerald-800 bg-emerald-800 text-white" : "border-emerald-100 text-emerald-950 hover:bg-emerald-50")}>{label}</button>)}
        </div>
        <input aria-label="Rechercher un soin" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un soin" className="mt-2 min-h-11 w-full rounded-lg border border-emerald-200 bg-[#f7faf7] px-3 text-sm text-emerald-950 focus-visible:outline-2 focus-visible:outline-emerald-800" />
        {visibles.length ? Array.from(groupes, ([cle, groupe]) => <div key={cle} className="mt-3.5">
          <h5 className="text-sm font-semibold text-emerald-800 capitalize">{cle}</h5>
          <div className="ml-1 border-l border-emerald-100 pl-2 sm:ml-2">
            {groupe.map((l) => <details key={l.key} className="group rounded-lg">
              <summary className="grid min-h-12 cursor-pointer list-none grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-2 rounded-lg py-1.5 pr-1 hover:bg-emerald-50 [&::-webkit-details-marker]:hidden">
                <time dateTime={jourCle(l.date)} aria-label={courte.format(l.date)} className="grid min-h-8 place-items-center rounded-md bg-emerald-50 text-sm font-bold tabular-nums text-emerald-950">{jour.format(l.date)}</time>
                <span className="min-w-0">
                  <strong className="block break-words text-sm text-emerald-950 sm:text-base">{l.name}</strong>
                  <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm">
                    <span className={"rounded px-1.5 text-sm font-semibold " + couleurs[l.kind]}>{libelles[l.kind]}</span>
                    {l.stage && <span className="font-semibold text-slate-700">{l.stage}</span>}
                  </span>
                  {!!l.warnings?.length && <span className="mt-1 block break-words text-sm font-semibold text-amber-950">{l.warnings.join(" · ")}</span>}
                </span>
                <ChevronDown size={16} className="mt-2 text-emerald-800 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="mb-1 ml-10 rounded-lg bg-emerald-50/60 px-3 py-2 text-sm text-slate-700">
                <p>Date : {courte.format(l.date)}{l.detail && <> · {l.detail}</>}</p>
                {l.openHref && <a href={l.openHref} className="inline-flex min-h-11 items-center font-semibold text-emerald-900 underline underline-offset-2">Ouvrir la saisie d’origine</a>}
              </div>
            </details>)}
          </div>
        </div>) : <p role="status" className="mt-3 text-sm text-slate-700">{lignes.length ? "Aucun soin dans cette sélection." : "-"}</p>}
      </section>
    </div>

    <details id="soins" className="mt-3 scroll-mt-24 rounded-2xl border border-emerald-100 bg-white px-3 sm:px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-emerald-900">Consulter ou modifier les saisies d’origine</summary>
      <div className="border-t border-emerald-100 pb-3 pt-2">{children}</div>
    </details>
  </section>;
}
