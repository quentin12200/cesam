export const dynamic = "force-dynamic";

import Link from "next/link";
import { PackageOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCategorie } from "@/lib/utils";
import { getPreparationsVaccinales } from "@/lib/vaccine-preparation-data";
import { unifierActesVaccinaux } from "@/lib/vaccine-acts";
import { construireGrilleVaccinale, extraireActionsPrevues, type AnimalGrille } from "@/lib/vaccine-grid";
import type { StatutProtocoleVaccinal } from "@/lib/vaccine-planner";
import { readGridProtocols, projectGridProtocols } from "@/lib/vaccine-grid-protocols";
import PreparationVaccinCard from "./PreparationVaccinCard";
import TableauVaccinal from "./TableauVaccinal";

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });

function achatConseille(achats: Array<{ doses: number; nombre: number }>, perte: number, conservationConnue: boolean): string {
  if (achats.length === 0) return "Aucun achat nécessaire";
  const formats = achats.map((achat) => `${achat.nombre} × ${achat.doses} doses`).join(" + ");
  if (perte <= 0) return formats;
  return `${formats} · ${perte} dose(s) ${conservationConnue ? "restante(s)" : "perdue(s)"}`;
}

const dateParis = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const jourParis = (date: Date) => {
  const champs = Object.fromEntries(dateParis.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${champs.year}-${champs.month}-${champs.day}`;
};
const dateJour = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });

export default async function VaccinsPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  const [groupes, protocolesDb, animauxDb, medicamentsVaccin] = await Promise.all([
    getPreparationsVaccinales(),
    readGridProtocols(),
    prisma.animal.findMany({
      where: { statut: "ACTIF" },
      select: {
        id: true, nutrav: true, nobovi: true, sexbov: true, danais: true, estGenisse: true, categorie: true,
        mere: { select: { nutrav: true, nobovi: true } },
        mereTravailManuel: true,
        mereNomManuel: true,
        groupe: { select: { nom: true } },
        _count: { select: { velagesVache: true } },
        saillies: {
          where: { gestation: { is: { etat: { in: ["VERT", "ROSE"] } } } },
          orderBy: { date: "desc" },
          take: 1,
          select: { gestation: { select: { id: true, dateVelagePrevue: true } } },
        },
        vaccinations: { where: { statut: "FAIT" }, select: { id: true, vaccin: true, date: true, statut: true, voie: true, dose: true, medicamentId: true, protocoleId: true, etapeProtocoleId: true, gestationId: true }, orderBy: { date: "asc" } },
        // Un vaccin peut être saisi comme simple Traitement (hors séance structurée) : il doit
        // quand même remonter comme fait dans la grille. Voir lib/vaccine-acts.ts.
        traitements: { where: { medicament: { categorie: "VACCIN" } }, select: { id: true, dateDebut: true, medicamentNom: true, medicamentId: true, voie: true, dose: true, uniteDosage: true, protocoleVaccinId: true, etapeProtocoleVaccinId: true, gestationId: true } },
        statutsProtocolesVaccinaux: { select: { protocoleId: true, statut: true, brancheInitialeId: true } },
      },
      orderBy: { nutrav: "asc" },
    }),
    // Les blocs de la grille viennent de la pharmacie, pas seulement des protocoles configurés :
    // un vaccin comme Bovigrip doit avoir son bloc même sans protocole actif.
    prisma.medicament.findMany({
      where: { OR: [{ categorie: "VACCIN", actif: true }, { nom: { contains: "BULTAVO" } }, { nom: { contains: "FCO3" } }] },
      select: { id: true, nom: true, voie: true },
      orderBy: { nom: "asc" },
    }),
  ]);

  const protocolesGrille = projectGridProtocols(protocolesDb);

  const animauxGrille: AnimalGrille[] = animauxDb.map((animal) => {
    const categorie = getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie);
    const gestation = animal.saillies[0]?.gestation ?? null;
    return {
      id: animal.id, nutrav: animal.nutrav, nom: animal.nobovi, sexe: animal.sexbov, danaisIso: animal.danais.toISOString(),
      mereNutrav: animal.mere?.nutrav ?? animal.mereTravailManuel ?? null,
      mereNom: animal.mere?.nobovi ?? animal.mereNomManuel ?? null,
      mereLiee: Boolean(animal.mere),
      categorie, nombreVelages: animal._count.velagesVache, groupeNom: animal.groupe?.nom ?? null,
      gestationId: gestation?.id ?? null, dateVelagePrevueIso: gestation?.dateVelagePrevue?.toISOString() ?? null,
      statutsProtocoles: animal.statutsProtocolesVaccinaux.map((statut) => ({
        protocoleId: statut.protocoleId,
        statut: statut.statut as StatutProtocoleVaccinal,
        brancheInitialeId: statut.brancheInitialeId,
      })),
      actes: unifierActesVaccinaux(
        animal.vaccinations.map((vaccination) => ({ ...vaccination, sourceType: "VACCINATION" as const, sourceId: vaccination.id })),
        animal.traitements,
      ),
    };
  });

  const grille = construireGrilleVaccinale(
    animauxGrille,
    protocolesGrille,
    medicamentsVaccin.map((m) => ({ medicamentId: m.id, nom: m.nom, voie: m.voie }))
  );
  const actionsPrevues = extraireActionsPrevues(grille).map((action) => ({
    animalId: action.animalId,
    nutrav: action.nutrav,
    nom: action.nom,
    medicamentId: action.medicamentId,
    medicamentNom: action.medicamentNom,
    protocoleId: action.protocoleId,
    etapeId: action.etapeId,
    etapeLabel: action.etapeLabel,
    typeEtape: action.typeEtape,
    statut: action.statut,
    dateMin: action.dateMin.toISOString(),
    dateMax: action.dateMax.toISOString(),
    dateVelageReference: action.dateVelageReference?.toISOString() ?? null,
  }));

  if (vue === "rappels-semaine") {
    const debut = new Date(`${jourParis(new Date())}T00:00:00Z`);
    debut.setUTCDate(debut.getUTCDate() - (debut.getUTCDay() + 6) % 7);
    const fin = new Date(debut);
    fin.setUTCDate(fin.getUTCDate() + 6);
    const debutIso = debut.toISOString().slice(0, 10);
    const finIso = fin.toISOString().slice(0, 10);
    const rappels = actionsPrevues.filter((action) => {
      const estRappel = action.typeEtape === "ENTRETIEN" || /\brappel\b/i.test(action.etapeLabel);
      const jourDebut = jourParis(new Date(action.dateMin));
      return estRappel && jourDebut >= debutIso && jourDebut <= finIso;
    }).sort((a, b) => a.dateMin.localeCompare(b.dateMin) || a.nutrav.localeCompare(b.nutrav, "fr", { numeric: true }));

    return (
      <main className="mx-auto max-w-4xl space-y-4 p-4 pb-24">
        <Link href="/sanitaire" className="text-sm font-semibold text-emerald-800 underline">Retour à Sanitaire</Link>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-black text-gray-900">Rappels vaccins cette semaine</h1>
            <p className="mt-1 text-sm text-gray-600">Du {dateJour.format(debut)} au {dateJour.format(fin)} · rappels dont la fenêtre commence cette semaine.</p>
          </div>
          <Link href="/sanitaire/vaccins?vue=tout" className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold">Tout afficher</Link>
        </header>
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Aperçu Lab en lecture seule. Les rappels commencés avant cette semaine restent dans « À faire ».</p>
        <Link href="/sanitaire/vaccins" className="inline-block text-sm font-semibold text-emerald-800 underline">Voir les échéances à faire et en retard</Link>
        {rappels.length === 0 ? <p className="rounded-xl border bg-white p-4">Aucun rappel trouvé pour cette période.</p> : (
          <ul className="divide-y rounded-xl border bg-white" aria-label="Rappels filtrés">
            {rappels.map((action) => (
              <li key={`${action.animalId}|${action.etapeId}`} className="grid gap-1 p-3 sm:grid-cols-[7rem_1fr_auto]">
                <span className="font-bold">{action.nutrav}</span>
                <span>{action.medicamentNom} · {action.etapeLabel}</span>
                <span className="text-sm text-gray-700">Dès le {dateJour.format(new Date(`${jourParis(new Date(action.dateMin))}T00:00:00Z`))}</span>
              </li>
            ))}
          </ul>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-3 p-3 pb-24">
      <header><h1 className="text-xl font-black text-gray-900">Tableau vaccinal</h1></header>
      <TableauVaccinal toutAfficher={vue === "tout"} gestionEcheancesLab={process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "labo"} actionsPrevues={actionsPrevues} blocs={grille.blocs} lignes={grille.lignes.map((ligne) => ({
        ...ligne,
        categorie: animauxGrille.find((animal) => animal.id === ligne.animalId)?.categorie ?? "",
        actes: ligne.actes.map((acte) => ({ ...acte, date: acte.date.toISOString() })),
        cellules: Object.fromEntries(Object.entries(ligne.cellules).map(([cle, cellule]) => [cle, {
          ...cellule,
          date: cellule.date ? cellule.date.toISOString() : null,
          actes: cellule.actes.map((acte) => ({ ...acte, date: acte.date.toISOString() })),
          prochaine: cellule.prochaine ? { ...cellule.prochaine, date: cellule.prochaine.date.toISOString(), fenetre: { debut: cellule.prochaine.fenetre.debut.toISOString(), fin: cellule.prochaine.fenetre.fin.toISOString() } } : null,
          fenetre: cellule.fenetre ? { debut: cellule.fenetre.debut.toISOString(), fin: cellule.fenetre.fin.toISOString() } : null,
          historiquesAValider: cellule.historiquesAValider.map((historique) => ({ ...historique, date: historique.date.toISOString() })),
        }])),
      }))} />
      {groupes.length === 0 && <section className="rounded-xl bg-white p-8 text-center text-sm text-gray-500 shadow-sm">Aucun protocole vaccinal actif.</section>}
      <details className="rounded-2xl bg-white p-4 shadow-sm">
        <summary className="cursor-pointer font-bold text-gray-900">Préparer une séance de vaccination</summary>
        <Link href="/config/protocoles?returnTo=%2Fsanitaire%2Fvaccins" className="mt-3 inline-block text-sm font-semibold text-green-800 underline">Modifier les protocoles</Link>
        <div className="mt-4 space-y-4">
          {groupes.map((groupe) => <PreparationVaccinCard key={groupe.protocoleId} groupe={{
            ...groupe,
            lignes: groupe.lignes.map((ligne) => ({ ...ligne, dateMin: ligne.dateMin.toISOString(), dateMax: ligne.dateMax.toISOString() })),
            flacons: { ...groupe.flacons, prochaineLimite: groupe.flacons.prochaineLimite?.toISOString() ?? null },
          }} />)}
        </div>
      <section id="stock" className="mt-4 rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 font-bold text-gray-900"><PackageOpen size={18} /> Stock / flacons</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {groupes.map((groupe) => (
            <div key={groupe.protocoleId} className="rounded-xl border p-3 text-sm">
              <b>{groupe.vaccin}</b>
              <dl className="mt-2 grid grid-cols-2 gap-1 text-xs">
                <dt className="text-gray-500">Stock Pharmacie</dt><dd className="text-right font-semibold">{groupe.stockPharmacie}</dd>
                <dt className="text-gray-500">Flacons ouverts</dt><dd className="text-right font-semibold">{groupe.flacons.ouverts}</dd>
                <dt className="text-gray-500">Doses restantes</dt><dd className="text-right font-semibold">{groupe.flacons.dosesRestantes}</dd>
                <dt className="text-gray-500">Prochaine limite</dt><dd className="text-right font-semibold">{groupe.flacons.prochaineLimite ? dateCourte.format(groupe.flacons.prochaineLimite) : "—"}</dd>
                <dt className="text-gray-500">Besoin maintenant</dt><dd className="text-right font-semibold">{groupe.dosesNecessaires} doses</dd>
                <dt className="text-gray-500">Achat conseillé</dt><dd className="text-right font-semibold">{groupe.conditionnementRenseigne ? achatConseille(groupe.flacons.achats, groupe.flacons.perte, groupe.flacons.conservationConnue) : "Impossible de calculer — conditionnement non renseigné"}</dd>
              </dl>
            </div>
          ))}
        </div>
      </section>
      </details>
    </main>
  );
}
