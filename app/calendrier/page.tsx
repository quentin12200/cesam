export const dynamic = "force-dynamic";

import { chargerEvenementsCalendrier } from "@/lib/calendrier-troupeau-data";
import { moisDepuisParametre, parametreMois } from "@/lib/calendrier-troupeau";
import { cleJourCalendrier, construireJoursCalendrier } from "@/lib/vaccine-agenda";
import CalendrierClient from "./CalendrierClient";

const titreMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });

export default async function CalendrierPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const params = await searchParams;
  const aujourdhui = new Date();
  const mois = moisDepuisParametre(params.mois, aujourdhui);
  const jours = construireJoursCalendrier(mois);
  const premier = jours[0].cle;
  const dernier = jours[jours.length - 1].cle;
  const finGrille = new Date(jours[jours.length - 1].date.getTime() + 12 * 60 * 60 * 1000);

  const evenements = (await chargerEvenementsCalendrier(finGrille, aujourdhui))
    .filter((evenement) => evenement.jour >= premier && evenement.jour <= dernier);

  const titre = titreMois.format(mois);
  return (
    <CalendrierClient
      titre={titre.charAt(0).toUpperCase() + titre.slice(1)}
      jours={jours.map((jour) => ({ cle: jour.cle, numero: jour.date.getDate(), dansMois: jour.dansMois }))}
      evenements={evenements}
      aujourdhui={cleJourCalendrier(aujourdhui)}
      moisAffiche={parametreMois(mois)}
      moisCourant={parametreMois(aujourdhui)}
      precedent={parametreMois(new Date(mois.getFullYear(), mois.getMonth() - 1, 1, 12))}
      suivant={parametreMois(new Date(mois.getFullYear(), mois.getMonth() + 1, 1, 12))}
    />
  );
}
