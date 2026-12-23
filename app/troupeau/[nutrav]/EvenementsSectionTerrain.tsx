"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HeartPulse, ChevronDown, Pencil, Pill, Clock, AlertTriangle, Search } from "lucide-react";
import { addDays } from "date-fns";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { getAttenteInfo, doitAfficherViande, doitAfficherLait } from "@/lib/withdrawal";
import { getCategorieLabel } from "@/lib/evenements-sanitaires";
import EvenementEditPanel from "./EvenementEditPanel";
import TraitementForm from "./TraitementForm";
import TraitementEditForm from "./TraitementEditForm";
import RecordActionsMenu from "@/components/RecordActionsMenu";
import { useOriginNavigation } from "@/lib/use-origin-navigation";
import { isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";

export interface TraitementRow {
  id: string;
  medicamentId?: string | null;
  medicamentNom: string;
  dateDebut: string;
  dureeJours: number;
  voie: string | null;
  frequence: string | null;
  dose: number | null;
  doseRecommandee: number | null;
  uniteDosage: string | null;
  poidsUtilise: number | null;
  motif: string | null;
  veterinaire: string | null;
  statut: string;
  delaiAttenteViandeJ: number | null;
  delaiAttenteLaitJ: number | null;
  ordonnanceNumero: string | null;
  ordonnanceId: string | null;
  ordonnanceAAssocier: boolean;
}

export interface ReponseRow {
  id: string;
  questionId: string;
  libelleEnregistre: string;
  valeur: string;
  questionType: string;
}

export interface EvenementRow {
  id: string;
  type: string;
  categorie: string | null;
  date: Date;
  moment: string | null;
  temperature: number | null;
  description: string | null;
  photos: string | null;
  constatePar: string | null;
  resolu: boolean;
  symptomes: { id: string; libelle: string; typeEvenementId: string | null }[];
  reponses: ReponseRow[];
  traitements: TraitementRow[];
}

function formatValeur(r: ReponseRow): string {
  try {
    const v = JSON.parse(r.valeur);
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "boolean") return v ? "Oui" : "Non";
    return String(v);
  } catch {
    return r.valeur;
  }
}

function SoinCard({ id, title, date, dateLabel, dateEnAvant = false, detail, status, statusClass, warning, initiallyOpen, children }: {
  id: string;
  title: string;
  date: Date;
  dateLabel?: string;
  dateEnAvant?: boolean;
  detail?: string;
  status?: string;
  statusClass?: string;
  warning?: React.ReactNode;
  initiallyOpen?: boolean;
  children: React.ReactNode;
}) {
  const dateAffichee = (
    <time dateTime={date.toISOString().slice(0, 10)} className={dateEnAvant
      ? "block whitespace-nowrap text-lg font-bold leading-tight tabular-nums text-emerald-950 sm:text-xl"
      : "block text-xs font-medium text-slate-600"}>
      {dateLabel && `${dateLabel} · `}{formatDate(date)}
    </time>
  );

  return (
    <details id={id} open={initiallyOpen || undefined} className="scroll-mt-24 rounded-2xl border border-emerald-200 bg-white [&[open]>summary>svg]:rotate-180">
      <summary className="flex min-h-16 cursor-pointer list-none items-start gap-2 rounded-2xl px-3 py-3 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-700 [&::-webkit-details-marker]:hidden sm:px-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className={dateEnAvant ? "grid gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-5" : undefined}>
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="min-w-0 break-words font-bold text-emerald-950">{title}</span>
              {status && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass}`}>{status}</span>}
            </div>
            {dateEnAvant && dateAffichee}
          </div>
          {detail && <p className="break-words text-sm text-slate-700">{detail}</p>}
          {!dateEnAvant && dateAffichee}
          {warning}
        </div>
        <ChevronDown size={18} aria-hidden="true" className="mt-1 shrink-0 text-emerald-800 transition-transform motion-reduce:transition-none" />
      </summary>
      <div className="border-t border-emerald-100 bg-slate-50/60 px-3 py-2 sm:px-4">{children}</div>
    </details>
  );
}

export function getSuiviTraitement(t: TraitementRow, affichageDelaiAttente?: string) {
  const now = new Date();
  const dateDebut = new Date(t.dateDebut);
  const dateFin = addDays(dateDebut, t.dureeJours);
  const enCours = now < dateFin && t.statut === "EN_COURS";
  const attente = getAttenteInfo(dateFin, t.delaiAttenteViandeJ, t.delaiAttenteLaitJ, now);
  const warnings = [
    attente.viandeInterdite ? "Viande : interdit" : null,
    attente.laitInterdit && doitAfficherLait(affichageDelaiAttente) ? "Lait : interdit" : null,
    attente.enAttenteViande && doitAfficherViande(affichageDelaiAttente) && attente.dateFinAttenteViande
      ? `Attente viande jusqu’au ${formatDate(attente.dateFinAttenteViande)}` : null,
    attente.enAttenteLait && doitAfficherLait(affichageDelaiAttente) && attente.dateFinAttenteLait
      ? `Attente lait jusqu’au ${formatDate(attente.dateFinAttenteLait)}` : null,
  ].filter(Boolean);
  return { dateDebut, dateFin, enCours, warnings };
}

function AvertissementSoin({ warnings }: { warnings: readonly (string | null)[] }) {
  if (!warnings.length) return null;
  return <p className="flex items-start gap-1.5 text-xs font-semibold text-amber-900">
    <AlertTriangle size={14} aria-hidden="true" className="shrink-0" /> {warnings.join(" · ")}
  </p>;
}

function TraitementCard({ t, affichageDelaiAttente, onTerminer, evenement, carnetCompact }: {
  t: TraitementRow;
  affichageDelaiAttente?: string;
  onTerminer: (id: string) => void;
  evenement?: string;
  carnetCompact?: boolean;
}) {
  const router = useRouter();
  const { hrefWithOrigin } = useOriginNavigation();
  const [editionOuverte, setEditionOuverte] = useState(false);
  const { dateDebut, dateFin, enCours, warnings } = getSuiviTraitement(t, affichageDelaiAttente);

  async function supprimer() {
    await fetch(`/api/traitements/${t.id}`, { method: "DELETE" });
    router.refresh();
  }

  const status = t.statut === "ANNULE" ? "Annulé" : enCours ? "En cours" : t.statut === "TERMINE" && !carnetCompact ? "Terminé" : undefined;
  const statusClass = enCours ? "bg-blue-100 text-blue-900" : "bg-slate-100 text-slate-700";
  return (
    <SoinCard id={`traitement-${t.id}`} title={t.medicamentNom} date={dateDebut} dateEnAvant
      detail={[t.motif, evenement].filter(Boolean).join(" · ")} status={status} statusClass={statusClass}
      warning={<AvertissementSoin warnings={warnings} />}>
      <div className="flex items-start justify-between gap-2 text-sm">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {t.voie && <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{t.voie}</span>}
            {t.frequence && <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{t.frequence}</span>}
            {t.dose != null && (
              <span className="text-xs text-gray-500">
                {t.dose} {t.uniteDosage ?? "ml"}
                {t.doseRecommandee != null && t.doseRecommandee !== t.dose && (
                  <span className="text-gray-400"> (reco. {t.doseRecommandee})</span>
                )}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-700">
            <span>Durée · {t.dureeJours} j</span>
            {t.veterinaire && <span>Vét. {t.veterinaire}</span>}
            {t.ordonnanceNumero && (
              t.ordonnanceId ? (
                <Link href={hrefWithOrigin(`/ordonnances/${t.ordonnanceId}`)} className="text-blue-600 hover:underline">
                  N° ordonnance : {t.ordonnanceNumero}
                </Link>
              ) : (
                <span>N° ordonnance : {t.ordonnanceNumero}</span>
              )
            )}
            {!t.ordonnanceNumero && t.ordonnanceAAssocier && (
              <span className="flex items-center gap-1 text-orange-600 font-medium">
                <AlertTriangle size={10} /> Ordonnance à associer
              </span>
            )}
            {enCours && (
              <span className="flex items-center gap-1 text-blue-600">
                <Clock size={10} /> jusqu&apos;au {formatDate(dateFin)}
              </span>
            )}
          </div>
        </div>
        <RecordActionsMenu
          onEdit={() => setEditionOuverte((ouverte) => !ouverte)}
          editLabel="Modifier le traitement"
          actions={[
            ...(t.statut === "EN_COURS" ? [{ label: "Terminer", onSelect: () => onTerminer(t.id) }] : []),
            {
              label: "Supprimer la saisie",
              tone: "danger" as const,
              confirmMessage: "Confirmer la suppression de ce traitement ?",
              onSelect: supprimer,
            },
          ]}
        />
      </div>
      {editionOuverte && (
        <TraitementEditForm
          traitement={t}
          onClose={() => setEditionOuverte(false)}
          onSaved={() => router.refresh()}
        />
      )}
    </SoinCard>
  );
}

function EvenementCard({ animalId, evt, affichageDelaiAttente, onTerminer, carnetCompact, initiallyOpen }: {
  animalId: string;
  evt: EvenementRow;
  affichageDelaiAttente?: string;
  onTerminer: (id: string) => void;
  carnetCompact?: boolean;
  initiallyOpen?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [detailsOuvert, setDetailsOuvert] = useState(false);
  const [editTemp, setEditTemp] = useState(false);
  const [tempValue, setTempValue] = useState(evt.temperature != null ? String(evt.temperature) : "");
  const [editionOuverte, setEditionOuverte] = useState(false);
  const [ajoutTraitementOuvert, setAjoutTraitementOuvert] = useState(false);

  async function toggleResolu() {
    setLoading(true);
    try {
      await fetch(`/api/evenements/${evt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolu: !evt.resolu }),
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function supprimer() {
    await fetch(`/api/evenements/${evt.id}`, { method: "DELETE" });
    router.refresh();
  }

  async function enregistrerTemp() {
    setLoading(true);
    try {
      await fetch(`/api/evenements/${evt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ temperature: tempValue !== "" ? Number(tempValue) : null }),
      });
      setEditTemp(false);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const medicaments = [...new Set(evt.traitements.map((traitement) => traitement.medicamentNom))];
  const preview = medicaments.slice(0, 2).join(" · ") + (medicaments.length > 2 ? ` · +${medicaments.length - 2}` : "");
  const warnings = [...new Set(evt.traitements.flatMap((t) => getSuiviTraitement(t, affichageDelaiAttente).warnings))];
  const planned = isPlannedEchoAction(evt);

  return (
    <SoinCard id={`evenement-${evt.id}`} title={evt.type} date={evt.date} initiallyOpen={initiallyOpen}
      dateLabel={planned ? "Échéance" : undefined} detail={preview}
      status={carnetCompact ? (planned && !evt.resolu ? "À prévoir" : undefined) : evt.resolu ? "Résolu" : planned ? "À prévoir" : "Ouvert"}
      statusClass={evt.resolu ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}
      warning={<AvertissementSoin warnings={warnings} />}>
      <div className="flex items-start justify-between gap-2 text-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {evt.categorie && <span className="text-xs font-medium text-slate-700">
              {evt.categorie === "ACTION_ECHO" ? "Action planifiée" : getCategorieLabel(evt.categorie)}
            </span>}
            {editTemp ? (
              <span className="flex items-center gap-1">
                <input
                  type="number" step="0.1" autoFocus value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") enregistrerTemp(); }}
                  className="w-16 border border-gray-300 rounded px-1.5 py-0.5 text-xs"
                />
                <button onClick={enregistrerTemp} className="text-xs text-blue-600">OK</button>
              </span>
            ) : (
              <button onClick={() => setEditTemp(true)} className="flex items-center gap-1 text-xs bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded-full hover:bg-orange-100">
                {evt.temperature != null ? `${evt.temperature}°C` : <><Pencil size={9} /> température</>}
              </button>
            )}
          </div>
          {evt.symptomes.length > 1 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {evt.symptomes.map((s) => (
                <span key={s.libelle} className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded-full">
                  {s.libelle}
                </span>
              ))}
            </div>
          )}
          {(evt.moment || evt.constatePar) && <div className="mt-1 text-xs text-slate-600">
            {[evt.moment, evt.constatePar ? `Constaté par ${evt.constatePar}` : null].filter(Boolean).join(" · ")}
          </div>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <RecordActionsMenu
            onEdit={() => setEditionOuverte((value) => !value)}
            editLabel="Modifier l’événement"
            actions={[
              { label: evt.resolu ? "Repasser à l’état précédent" : "Marquer résolu", onSelect: toggleResolu },
              {
                label: "Supprimer la saisie",
                tone: "danger",
                confirmMessage: "Confirmer la suppression de cet événement ?",
                onSelect: supprimer,
              },
            ]}
          />
        </div>
      </div>

      {evt.description && (
        <div className="text-xs text-gray-500 mt-1">{evt.description}</div>
      )}
      {evt.photos && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={evt.photos} alt={evt.type} className="mt-2 h-20 rounded-lg border border-gray-200 object-cover" />
      )}

      {evt.reponses.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setDetailsOuvert((v) => !v)}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
          >
            <ChevronDown size={12} className={`transition-transform ${detailsOuvert ? "rotate-180" : ""}`} />
            Précisions ({evt.reponses.length})
          </button>
          {detailsOuvert && (
            <div className="mt-1.5 bg-gray-50 rounded-lg p-2 space-y-1">
              {evt.reponses.map((r) => (
                <div key={r.id} className="text-xs text-gray-600 flex justify-between gap-2">
                  <span className="text-gray-400">{r.libelleEnregistre}</span>
                  <span className="font-medium">{formatValeur(r)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {evt.traitements.length > 0 && (
        <div className="mt-3 pt-3 border-t border-blue-100">
          <div className="flex items-center gap-1.5 mb-2 text-xs font-semibold text-blue-700">
            <Pill size={13} />
            Traitements associés ({evt.traitements.length})
          </div>
          <div className="space-y-1.5">
            {evt.traitements.map((t) => (
              <TraitementCard key={t.id} t={t} affichageDelaiAttente={affichageDelaiAttente} onTerminer={onTerminer} carnetCompact={carnetCompact} />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-gray-100">
        <button
          onClick={() => setAjoutTraitementOuvert((v) => !v)}
          className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100"
        >
          <Pill size={12} />
          {ajoutTraitementOuvert ? "Fermer" : "Ajouter un médicament"}
        </button>
      </div>

      {ajoutTraitementOuvert && (
        <div className="mt-2">
          <TraitementForm
            animalId={animalId}
            evenementId={evt.id}
            onClose={() => setAjoutTraitementOuvert(false)}
          />
        </div>
      )}

      {editionOuverte && (
        <EvenementEditPanel
          evenementId={evt.id}
          symptomes={evt.symptomes}
          reponses={evt.reponses.map((r) => ({ questionId: r.questionId, valeur: r.valeur }))}
          onClose={() => setEditionOuverte(false)}
          onChanged={() => router.refresh()}
        />
      )}
    </SoinCard>
  );
}

interface Props {
  animalId: string;
  evenements: EvenementRow[];
  traitementsOrphelins: TraitementRow[];
  affichageDelaiAttente?: string;
  carnetCompact?: boolean;
  ouvrirEvenementId?: string;
}

export default function EvenementsSection({ animalId, evenements, traitementsOrphelins, affichageDelaiAttente, carnetCompact, ouvrirEvenementId }: Props) {
  const router = useRouter();

  const [view, setView] = useState<"all" | "traitements" | "evenements">("all");
  const [query, setQuery] = useState("");

  async function terminer(id: string) {
    await fetch(`/api/traitements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut: "TERMINE" }),
    });
    router.refresh();
  }

  type Item =
    | { kind: "evenement"; date: number; evt: EvenementRow }
    | { kind: "traitement"; date: number; t: TraitementRow; evenement?: string };

  const events = evenements.map((evt): Item => ({ kind: "evenement", date: evt.date.getTime(), evt }));
  const standalone = traitementsOrphelins.map((t): Item => ({ kind: "traitement", date: new Date(t.dateDebut).getTime(), t }));
  const treatments = [
    ...standalone,
    ...evenements.flatMap((evt) => evt.traitements.map((t): Item => ({
      kind: "traitement", date: new Date(t.dateDebut).getTime(), t, evenement: evt.type,
    }))),
  ];
  const views = [
    { id: "all", label: "Tout", items: [...events, ...standalone] },
    { id: "traitements", label: "Traitements", items: treatments },
    { id: "evenements", label: "Événements", items: events },
  ] as const;

  const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");
  const search = normalize(query.trim());
  const items = (views.find((entry) => entry.id === view)?.items ?? [])
    .filter((item) => {
      const fields = item.kind === "evenement"
        ? [item.evt.type, item.evt.description, ...item.evt.traitements.flatMap((t) => [t.medicamentNom, t.motif, t.ordonnanceNumero])]
        : [item.t.medicamentNom, item.t.motif, item.evenement, item.t.ordonnanceNumero];
      return !search || fields.some((field) => field && normalize(field).includes(search));
    })
    .sort((a, b) => b.date - a.date);

  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 font-bold text-emerald-950">
        <HeartPulse size={18} aria-hidden="true" /> Historique des soins
      </h3>
      {views[0].items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filtrer les soins" className="flex flex-wrap gap-1.5">
            {views.map((entry) => (
              <button key={entry.id} type="button" aria-pressed={view === entry.id} onClick={() => setView(entry.id)}
                className={`min-h-11 rounded-full border px-3 text-xs font-bold transition-colors sm:text-sm ${view === entry.id ? "border-emerald-800 bg-emerald-100 text-emerald-950" : "border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50"}`}>
                {entry.label} · {entry.items.length}
              </button>
            ))}
          </div>
          <label className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 text-emerald-900 sm:w-auto sm:flex-1 sm:basis-48 sm:max-w-xs">
            <Search size={16} aria-hidden="true" className="shrink-0" />
            <span className="sr-only">Rechercher un soin</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un soin"
              className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:outline-2 focus-visible:outline-emerald-700" />
          </label>
        </div>
      )}
      {items.length > 0 ? (
        <div className="space-y-2">
          {items.map((item) => item.kind === "evenement" ? (
            <EvenementCard key={`e-${item.evt.id}`} animalId={animalId} evt={item.evt} affichageDelaiAttente={affichageDelaiAttente} onTerminer={terminer} carnetCompact={carnetCompact} initiallyOpen={item.evt.id === ouvrirEvenementId} />
          ) : (
            <TraitementCard key={`t-${item.t.id}`} t={item.t} evenement={item.evenement} affichageDelaiAttente={affichageDelaiAttente} onTerminer={terminer} carnetCompact={carnetCompact} />
          ))}
        </div>
      ) : <p role="status" className="rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-700">
        {views[0].items.length === 0 ? "Aucun soin enregistré." : search ? "Aucun soin trouvé." : "Aucune saisie dans cette vue."}
      </p>}
    </div>
  );
}
