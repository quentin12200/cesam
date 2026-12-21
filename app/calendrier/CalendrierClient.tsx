"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, CircleCheck, List } from "lucide-react";
import {
  CATEGORIES_CALENDRIER,
  LIBELLE_COURT,
  grouperParJour,
  type CategorieCalendrier,
  type EvenementCalendrier,
  type TypeEvenement,
} from "@/lib/calendrier-troupeau";

type Jour = { cle: string; numero: number; dansMois: boolean };

const JOURS_SEMAINE = [
  ["L", "lundi"], ["M", "mardi"], ["M", "mercredi"], ["J", "jeudi"], ["V", "vendredi"], ["S", "samedi"], ["D", "dimanche"],
] as const;

const COULEUR = Object.fromEntries(CATEGORIES_CALENDRIER.map((categorie) => [categorie.id, categorie.couleur])) as Record<CategorieCalendrier, string>;

const LIBELLES_TYPES: Record<TypeEvenement, string> = {
  VELAGE: "Vêlages",
  ECHO: "Échographies",
  RETOUR_CHALEUR: "Retours en chaleur",
  BOLUS: "Bolus avant vêlage",
  VACCIN: "Vaccins",
  FIN_ATTENTE: "Fins de délai d’attente viande",
  BOUCLAGE: "Bouclages",
  SEVRAGE: "Sevrages et tarissements",
  NOTE: "Notes terrain",
};

const titreJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
function libelleJour(cle: string) {
  const texte = titreJour.format(new Date(`${cle}T12:00:00Z`));
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

function CarteEvenement({ evenement, date }: { evenement: EvenementCalendrier; date?: string }) {
  const { animal, numerosAnimaux = [], echeance } = evenement;
  const numeros = animal ? [animal.nutrav] : numerosAnimaux;

  return (
    <li
      className="flex items-start gap-3 rounded-2xl border border-l-4 border-gray-100 bg-white px-3 py-2.5 shadow-sm"
      style={{ borderLeftColor: COULEUR[evenement.categorie] }}
    >
      <div className="min-w-0 flex-1 space-y-1">
        {numeros.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {numeros.map((numero) => (
              <Link
                key={numero}
                href={`/troupeau/${encodeURIComponent(numero)}`}
                className="inline-flex min-h-9 items-center rounded-lg bg-green-50 px-2.5 font-mono text-lg leading-tight font-bold text-green-900 hover:bg-green-100"
              >
                {numero}
              </Link>
            ))}
            {animal?.nom && <span className="text-xs font-medium text-gray-700">{animal.nom}</span>}
          </div>
        )}
        {echeance ? (
          <p className="text-sm font-bold text-gray-900">{echeance}</p>
        ) : date && (
          <time dateTime={evenement.jour} className="block text-sm font-bold text-gray-900">{date}</time>
        )}
        <p className="text-xs font-medium text-gray-700">{evenement.titre}</p>
        {evenement.detail && <p className="text-xs text-gray-600">{evenement.detail}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {evenement.enAttente && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">À faire</span>
        )}
        <Link href={evenement.href} className="inline-flex min-h-9 items-center gap-0.5 rounded-lg px-1.5 text-xs font-semibold text-green-800 hover:bg-green-50">
          Ouvrir <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </li>
  );
}

function ListeParType({ evenements, aujourdhui }: { evenements: EvenementCalendrier[]; aujourdhui?: string }) {
  const groupes = new Map<TypeEvenement, EvenementCalendrier[]>();
  for (const evenement of evenements) {
    const groupe = groupes.get(evenement.type);
    if (groupe) groupe.push(evenement);
    else groupes.set(evenement.type, [evenement]);
  }

  const Titre = aujourdhui ? "h3" : "h4";
  return (
    <div className="space-y-4">
      {[...groupes].map(([type, groupe]) => (
        <div key={type} className="space-y-2">
          <Titre className="flex items-center gap-2 rounded-xl bg-gray-100 px-3 py-2 text-sm font-bold text-gray-800">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: COULEUR[groupe[0].categorie] }} />
            {LIBELLES_TYPES[type]}
            <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs tabular-nums text-gray-700">{groupe.length}</span>
          </Titre>
          <ul className="space-y-2">
            {groupe.map((evenement) => (
              <CarteEvenement
                key={evenement.id}
                evenement={evenement}
                date={aujourdhui && (evenement.jour === aujourdhui ? "Aujourd’hui" : libelleJour(evenement.jour))}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function CalendrierClient({
  titre,
  jours,
  evenements,
  aujourdhui,
  moisAffiche,
  moisCourant,
  precedent,
  suivant,
}: {
  titre: string;
  jours: Jour[];
  evenements: EvenementCalendrier[];
  aujourdhui: string;
  moisAffiche: string;
  moisCourant: string;
  precedent: string;
  suivant: string;
}) {
  const [actives, setActives] = useState<Set<CategorieCalendrier>>(() => new Set(CATEGORIES_CALENDRIER.map((categorie) => categorie.id)));
  const [vue, setVue] = useState<"mois" | "liste">("mois");
  const joursDuMois = jours.filter((jour) => jour.dansMois);
  const [selection, setSelection] = useState<string>(() =>
    joursDuMois.some((jour) => jour.cle === aujourdhui) ? aujourdhui : joursDuMois[0]?.cle ?? aujourdhui,
  );

  const visibles = useMemo(() => evenements.filter((evenement) => actives.has(evenement.categorie)), [evenements, actives]);
  const parJour = useMemo(() => grouperParJour(visibles), [visibles]);
  const totauxMois = useMemo(() => {
    const cles = new Set(joursDuMois.map((jour) => jour.cle));
    const totaux = Object.fromEntries(CATEGORIES_CALENDRIER.map((categorie) => [categorie.id, 0])) as Record<CategorieCalendrier, number>;
    for (const evenement of evenements) if (cles.has(evenement.jour)) totaux[evenement.categorie] += 1;
    return totaux;
  }, [evenements, joursDuMois]);

  function basculer(categorie: CategorieCalendrier) {
    setActives((courant) => {
      const suivantes = new Set(courant);
      if (suivantes.has(categorie)) suivantes.delete(categorie);
      else suivantes.add(categorie);
      return suivantes;
    });
  }

  const evenementsSelection = parJour.get(selection) ?? [];
  // Mois en cours : d'aujourd'hui jusqu'à la fin de la grille (début du mois suivant compris).
  const joursListe = moisAffiche === moisCourant ? jours.filter((jour) => jour.cle >= aujourdhui) : joursDuMois;
  const evenementsListe = joursListe.flatMap((jour) => parJour.get(jour.cle) ?? []);

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <CalendarDays size={22} className="text-green-700" /> Calendrier
          </h1>
          <p className="text-xs text-gray-500">Ce qu’il y a à faire sur le troupeau</p>
        </div>
        <div role="group" aria-label="Affichage" className="inline-flex rounded-xl bg-gray-100 p-1">
          {([["mois", "Mois", CalendarDays], ["liste", "Liste", List]] as const).map(([valeur, label, Icone]) => (
            <button
              key={valeur}
              type="button"
              aria-pressed={vue === valeur}
              onClick={() => setVue(valeur)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition ${vue === valeur ? "bg-white text-green-800 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}
            >
              <Icone size={16} /> {label}
            </button>
          ))}
        </div>
      </header>

      <nav aria-label="Changer de mois" className="flex items-center justify-between gap-2 rounded-2xl bg-white p-2 shadow-sm">
        <Link href={`/calendrier?mois=${precedent}`} aria-label="Mois précédent" className="flex h-11 w-11 items-center justify-center rounded-xl text-gray-700 hover:bg-gray-100">
          <ChevronLeft size={22} />
        </Link>
        <div className="flex flex-col items-center">
          <h2 className="text-lg font-black text-gray-900">{titre}</h2>
          {moisAffiche !== moisCourant && (
            <Link href="/calendrier" className="text-xs font-semibold text-green-800 underline-offset-2 hover:underline">Revenir à aujourd’hui</Link>
          )}
        </div>
        <Link href={`/calendrier?mois=${suivant}`} aria-label="Mois suivant" className="flex h-11 w-11 items-center justify-center rounded-xl text-gray-700 hover:bg-gray-100">
          <ChevronRight size={22} />
        </Link>
      </nav>

      <div className="flex flex-wrap gap-1.5" aria-label="Catégories affichées">
        {CATEGORIES_CALENDRIER.map((categorie) => {
          const active = actives.has(categorie.id);
          return (
            <button
              key={categorie.id}
              type="button"
              aria-pressed={active}
              onClick={() => basculer(categorie.id)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition ${active ? "border-gray-300 bg-white text-gray-900 shadow-sm" : "border-dashed border-gray-300 bg-transparent text-gray-500"}`}
            >
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${active ? "" : "opacity-40"}`} style={{ backgroundColor: categorie.couleur }} />
              {categorie.label}
              <span className="font-bold tabular-nums">{totauxMois[categorie.id]}</span>
            </button>
          );
        })}
      </div>

      {vue === "mois" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section aria-label={`Mois de ${titre}`} className="rounded-2xl bg-white p-2 shadow-sm sm:p-3">
            <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-semibold text-gray-500">
              {JOURS_SEMAINE.map(([court, long]) => (
                <abbr key={long} title={long} className="no-underline">{court}</abbr>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {jours.map((jour) => {
                const liste = parJour.get(jour.cle) ?? [];
                const categories = [...new Set(liste.map((evenement) => evenement.categorie))];
                const estAujourdhui = jour.cle === aujourdhui;
                const choisi = jour.cle === selection;
                return (
                  <button
                    key={jour.cle}
                    type="button"
                    aria-pressed={choisi}
                    aria-label={`${libelleJour(jour.cle)}${estAujourdhui ? " (aujourd’hui)" : ""} : ${liste.length === 0 ? "rien de prévu" : `${liste.length} événement${liste.length > 1 ? "s" : ""}`}`}
                    onClick={() => setSelection(jour.cle)}
                    className={`flex min-h-14 flex-col items-stretch gap-1 rounded-xl border p-1 text-left transition sm:min-h-24 sm:p-1.5 ${
                      choisi ? "border-green-700 bg-green-50 ring-2 ring-green-700/20" : "border-transparent hover:border-gray-200 hover:bg-gray-50"
                    } ${jour.dansMois ? "" : "opacity-40"}`}
                  >
                    <span className={`flex h-7 w-7 items-center justify-center self-center rounded-full text-sm font-semibold tabular-nums sm:self-start ${estAujourdhui ? "bg-green-800 text-white" : "text-gray-800"}`}>
                      {jour.numero}
                    </span>
                    {liste.length > 0 && (
                      <>
                        {/* Téléphone : une pastille par catégorie et le nombre. */}
                        <span className="flex items-center justify-center gap-0.5 sm:hidden" aria-hidden="true">
                          {categories.map((categorie) => (
                            <span key={categorie} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: COULEUR[categorie] }} />
                          ))}
                          <span className="ml-0.5 text-[10px] font-bold tabular-nums text-gray-700">{liste.length}</span>
                        </span>
                        {/* Ordinateur : les deux premiers événements, puis « +n ». */}
                        <span className="hidden flex-col gap-0.5 sm:flex" aria-hidden="true">
                          {liste.slice(0, 2).map((evenement) => (
                            <span
                              key={evenement.id}
                              className="truncate rounded border-l-[3px] bg-gray-50 pl-1 text-[11px] leading-5 text-gray-800"
                              style={{ borderLeftColor: COULEUR[evenement.categorie] }}
                            >
                              <span className="font-bold">{evenement.animal?.nutrav ?? evenement.numerosAnimaux?.[0]}</span>{" "}
                              {LIBELLE_COURT[evenement.type]}
                            </span>
                          ))}
                          {liste.length > 2 && <span className="px-1 text-[11px] font-semibold text-gray-600">+{liste.length - 2}</span>}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-live="polite" aria-label="Événements du jour choisi" className="space-y-2">
            <h3 className="flex items-center gap-2 px-1 text-base font-bold text-gray-900">
              {libelleJour(selection)}
              {selection === aujourdhui && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Aujourd’hui</span>}
            </h3>
            {evenementsSelection.length === 0 ? (
              <p className="flex min-h-14 items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-900">
                <CircleCheck size={20} className="shrink-0 text-green-600" /> Rien de prévu ce jour-là.
              </p>
            ) : (
              <ListeParType evenements={evenementsSelection} />
            )}
          </section>
        </div>
      ) : (
        <section aria-label={`Liste de ${titre}`} className="space-y-4">
          {evenementsListe.length === 0 ? (
            <p className="flex min-h-14 items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-900">
              <CircleCheck size={20} className="shrink-0 text-green-600" /> Rien de prévu sur ce mois.
            </p>
          ) : (
            <ListeParType evenements={evenementsListe} aujourdhui={aujourdhui} />
          )}
        </section>
      )}
    </div>
  );
}
