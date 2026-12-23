import { formatAgeTerrain } from "@/lib/animal-age";
import { formatDate } from "@/lib/utils";

type AnimalDeath = { date: Date; naissance: Date; femelle: boolean };

export function formatAnimalDeathStatus({ date, naissance, femelle }: AnimalDeath) {
  const age = date >= naissance ? formatAgeTerrain(naissance, date) : null;
  const statut = `${femelle ? "Décédée" : "Décédé"} le ${formatDate(date)}`;
  if (age === "0 j") return `${statut}, le jour de sa naissance`;
  return age ? `${statut} à l’âge de ${age}` : statut;
}

export default function AnimalDeathStatus(deces: AnimalDeath) {
  return (
    <span className="inline-block max-w-full rounded-xl bg-rose-100 px-2.5 py-1 text-xs font-bold leading-snug text-rose-950 sm:text-sm">
      {formatAnimalDeathStatus(deces)}
    </span>
  );
}
