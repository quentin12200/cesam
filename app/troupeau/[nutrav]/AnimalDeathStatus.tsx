import { formatAgeTerrain } from "@/lib/animal-age";
import { formatDate } from "@/lib/utils";

export default function AnimalDeathStatus({ date, naissance, femelle }: {
  date: Date;
  naissance: Date;
  femelle: boolean;
}) {
  const age = date >= naissance ? formatAgeTerrain(naissance, date) : null;

  return (
    <span className="inline-block max-w-full rounded-xl bg-rose-100 px-2.5 py-1 text-xs font-bold leading-snug text-rose-950 sm:text-sm">
      {femelle ? "Décédée" : "Décédé"} le {formatDate(date)}
      {age === "0 j" ? ", le jour de sa naissance" : age && ` à l’âge de ${age}`}
    </span>
  );
}
