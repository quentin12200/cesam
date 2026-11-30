"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, LayoutGrid, List, MapPin, Search, Sparkles, Star } from "lucide-react";
import { differenceInDays } from "date-fns";
import { formatAgeCompact, getCategorie, getCategorieLabel, getEtatGestation } from "@/lib/utils";
import type { AnimalRow } from "./TroupeauTableau";
import TroupeauMobileList from "./TroupeauMobileList";
import QuickActionsBar from "./[nutrav]/QuickActionsBar";
import ReproductionCycleSummary from "./ReproductionCycleSummary";
import styles from "./cockpit.module.css";

const labels: Record<string, string> = { VERT: "Pleine", ROSE: "Vêlage proche", JAUNE: "À écho", GRIS: "En attente", ROUGE: "Vide", REPOS: "Repos" };
const tones: Record<string, string> = { VERT: "green", ROSE: "gold", JAUNE: "gold", GRIS: "purple", ROUGE: "rose", REPOS: "blue" };
const filters = ["Tous", "À écho", "Vêlage proche", "Pleines", "Favoris"] as const;
type Filter = typeof filters[number];

export default function TroupeauCockpit({ animaux, postCalvingRestDays }: { animaux: AnimalRow[]; postCalvingRestDays: number }) {
  const [classic, setClassic] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("Tous");
  const [view, setView] = useState("liste");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [tour, setTour] = useState(false);
  const [sort, setSort] = useState("priorite");

  const rows = animaux.map(animal => {
    const category = getCategorie(animal.sexbov, new Date(animal.danais), animal.estGenisse, animal.categorie);
    const reproduction = ["VACHE", "MOYENNE_GENISSE", "GRANDE_GENISSE", "A_ENGRAISSER"].includes(category)
      ? animal.reproductionEtatManuel ?? getEtatGestation(animal.saillieDate ? new Date(animal.saillieDate) : null, animal.gestationEtat, animal.gestationVelagePrevue ? new Date(animal.gestationVelagePrevue) : null, animal.velageDate ? new Date(animal.velageDate) : null, false, postCalvingRestDays)
      : null;
    const echo = animal.aEchographier || reproduction === "JAUNE";
    const imminent = reproduction === "ROSE";
    const days = animal.gestationVelagePrevue ? differenceInDays(new Date(animal.gestationVelagePrevue), new Date()) : null;
    const task = echo ? "Échographie à prévoir" : imminent ? (days !== null && days >= 0 ? `Vêlage prévu dans ${days} j` : "Vêlage à surveiller") : animal.enAttente ? "Vente interdite · délai sanitaire" : animal.dernierPoids !== null ? `Dernière pesée · ${animal.dernierPoids} kg` : "Ouvrir le suivi de l’animal";
    return { animal, reproduction, echo, imminent, task, priority: echo || imminent, lot: animal.groupeNom || "Sans lot" };
  });
  const visible = rows.filter(({ animal: a, echo, imminent, reproduction }) =>
    `${a.nutrav} ${a.nobovi ?? ""} ${a.mereNutrav ?? ""} ${a.mereNom ?? ""} ${a.pereNumero ?? ""} ${a.pereNom ?? ""}`.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr")) &&
    (filter === "Tous" || (filter === "À écho" && echo) || (filter === "Vêlage proche" && imminent) || (filter === "Pleines" && (reproduction === "VERT" || imminent)) || (filter === "Favoris" && favorites.has(a.id)))
  ).sort((a, b) => sort === "nom" ? (a.animal.nobovi ?? "").localeCompare(b.animal.nobovi ?? "", "fr") : sort === "numero" ? a.animal.nutrav.localeCompare(b.animal.nutrav, "fr", { numeric: true }) : Number(b.priority) - Number(a.priority));
  const groups = new Map<string, typeof visible>();
  for (const row of visible) groups.set(row.lot, [...(groups.get(row.lot) ?? []), row]);
  const pointed = rows.filter(r => checked.has(r.animal.id)).length;
  function toggle(current: Set<string>, id: string) { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }

  function card(row: typeof rows[number]) {
    const { animal: a, reproduction, task, priority } = row;
    const open = expanded === a.id;
    return <article key={a.id} className={`${styles.card} ${styles[tones[reproduction ?? ""] ?? "purple"]} ${tour && checked.has(a.id) ? styles.visited : ""}`}>
      <div className={styles.cardHead}>
        {tour && <button type="button" className={styles.check} aria-label={`Pointer ${a.nutrav}`} aria-pressed={checked.has(a.id)} onClick={() => setChecked(current => toggle(current, a.id))}>{checked.has(a.id) && <Check size={18} />}</button>}
        <Link href={`/troupeau/${a.nutrav}`} className={styles.identity}><span className={styles.number}>{a.nutrav}</span><span className={styles.name}>{a.nobovi || "Sans nom"}<small>{formatAgeCompact(new Date(a.danais))} · {getCategorieLabel(a.sexbov, new Date(a.danais), a.estGenisse, a.categorie)}</small></span></Link>
        <button type="button" className={`${styles.favorite} ${favorites.has(a.id) ? styles.isFavorite : ""}`} aria-label={`Favori ${a.nutrav}`} aria-pressed={favorites.has(a.id)} onClick={() => setFavorites(current => toggle(current, a.id))}><Star size={20} fill={favorites.has(a.id) ? "currentColor" : "none"} /></button>
      </div>
      <div className={styles.statusRow}><span className={styles.badge}><i />{reproduction ? labels[reproduction] ?? reproduction : a.sexbov === "M" ? "Mâle" : "Femelle"}</span><span className={styles.location}><MapPin size={12} />{row.lot}</span></div>
      <button type="button" className={styles.task} aria-expanded={open} aria-controls={`cockpit-${a.id}`} onClick={() => setExpanded(open ? null : a.id)}><span className={priority ? styles.priorityDot : styles.calmDot} /><span>{task}</span><ChevronDown size={16} className={open ? styles.rotated : ""} /></button>
      <div id={`cockpit-${a.id}`} hidden={!open}>{open && <div className={styles.details}>
        <ReproductionCycleSummary summary={a.reproductionSummary} compact />
        <div className={styles.parents}><span>Mère<strong>{[a.mereNutrav, a.mereNom].filter(Boolean).join(" · ") || "Non renseignée"}</strong></span><span>Père<strong>{[a.pereNumero, a.pereNom].filter(Boolean).join(" · ") || "Non renseigné"}</strong></span></div>
        {a.enAttente && <span className={styles.warning}>Vente interdite · délai sanitaire</span>}
        <div className={styles.actions}><Link href={`/troupeau/${a.nutrav}`}>Ouvrir la fiche complète →</Link></div>
        {a.statut === "ACTIF" && <QuickActionsBar animalId={a.id} nutrav={a.nutrav} isFemelle={a.sexbov === "F"} isActif saillieDate={a.saillieDate} inlineActions />}
      </div>}</div>
    </article>;
  }

  return <section className={styles.lab} aria-label="Cockpit interactif du troupeau">
    <div className={styles.breadcrumb}><span><Sparkles size={14} /> COCKPIT TROUPEAU · LAB</span><button type="button" onClick={() => setClassic(!classic)}>{classic ? "Essayer le cockpit" : "Vue classique"}</button></div>
    {classic ? <TroupeauMobileList animaux={animaux} postCalvingRestDays={postCalvingRestDays} /> : <>
      <header className={styles.heading}><div><p>VOTRE TROUPEAU, AUTREMENT</p><h2>Chaque animal compte<span>.</span></h2></div></header>
      <p className={styles.intro}>Repérez. Dépliez. Agissez.</p>
      <div className={styles.overview} aria-label="Accès aux priorités">
        <button type="button" onClick={() => setFilter("Tous")}><strong>{rows.length}</strong><span>animaux dans cette sélection</span></button>
        <button type="button" onClick={() => setFilter("À écho")}><strong>{rows.filter(r => r.echo).length}</strong><span>échographies à prévoir</span></button>
        <button type="button" onClick={() => setFilter("Vêlage proche")}><strong>{rows.filter(r => r.imminent).length}</strong><span>vêlages à surveiller</span></button>
      </div>
      <div className={styles.toolbar}><h3>Mes animaux</h3><button type="button" className={`${styles.tourButton} ${tour ? styles.activeTour : ""}`} aria-pressed={tour} onClick={() => setTour(!tour)}><Check size={16} />{tour ? "Quitter la tournée" : "Mode tournée"}</button></div>
      {tour && <div className={styles.tourBanner}><div><strong>Votre tournée · {pointed} / {rows.length}</strong><span>Pointez les animaux rencontrés. Le pointage et les favoris restent dans cette vue, jusqu’au rechargement.</span></div><button type="button" onClick={() => setChecked(new Set())}>Recommencer</button><progress aria-label="Animaux pointés" max={Math.max(rows.length, 1)} value={pointed} /></div>}
      <div className={styles.search}><Search size={19} /><input aria-label="Rechercher dans la sélection" placeholder="Un numéro, un nom, un parent…" value={query} onChange={e => setQuery(e.target.value)} />{query && <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery("")}>×</button>}</div>
      <div className={styles.filters} aria-label="Filtres du cockpit">{filters.map(f => <button type="button" key={f} aria-pressed={filter === f} className={filter === f ? styles.selectedFilter : ""} onClick={() => setFilter(f)}>{f}{f === "Favoris" ? ` · ${favorites.size}` : ""}</button>)}</div>
      <div className={styles.listControls}><span aria-live="polite">{visible.length} {visible.length > 1 ? "animaux" : "animal"}</span><div><select aria-label="Trier le cockpit" value={sort} onChange={e => setSort(e.target.value)}><option value="priorite">Priorité d’abord</option><option value="numero">Par numéro</option><option value="nom">Par nom</option></select><div className={styles.viewSwitch}><button type="button" aria-label="Vue liste" aria-pressed={view === "liste"} onClick={() => setView("liste")}><List size={17} /></button><button type="button" aria-label="Vue par lots" aria-pressed={view === "lots"} onClick={() => setView("lots")}><LayoutGrid size={17} /></button></div></div></div>
      {visible.length === 0 ? <div className={styles.empty}><Search size={28} /><h3>Aucun animal dans cette vue</h3><p>La recherche porte sur la sélection des filtres du troupeau.</p><button type="button" onClick={() => { setFilter("Tous"); setQuery(""); }}>Réinitialiser le cockpit</button></div> : view === "liste" ? <div className={styles.cards}>{visible.map(card)}</div> : <div className={styles.lots}>{[...groups].map(([name, group]) => <section key={name}><h3><MapPin size={16} />{name}<span>{group.length}</span></h3>{group.map(card)}</section>)}</div>}
      <p className={styles.footer}>Touchez une priorité pour déplier le suivi. L’étoile garde vos animaux à portée de main.</p>
    </>}
  </section>;
}
