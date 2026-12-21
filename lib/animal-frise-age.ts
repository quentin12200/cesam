import { formatAgeTerrain } from "./animal-age.ts";

const jourParis = new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Paris", year:"numeric", month:"2-digit", day:"2-digit"});

export function tempsEcouleFrise(date: string, reference: string) {
  const evenement = new Date(date);
  const maintenant = new Date(reference);
  if (!Number.isFinite(+evenement) || !Number.isFinite(+maintenant)) return null;
  const jour = jourParis.format(evenement);
  const aujourdHui = jourParis.format(maintenant);
  if (jour > aujourdHui) return null;
  if (jour === aujourdHui) return "Aujourd’hui";
  return "Il y a " + formatAgeTerrain(jour + "T12:00:00Z", new Date(aujourdHui + "T12:00:00Z"));
}
