import { formatAgeTerrain } from "@/lib/animal-age";
import { formatDate } from "@/lib/utils";
import type { SortieAffichee } from "@/lib/animal-exit-display";
import AnimalDeathStatus from "./AnimalDeathStatus";
import { lotWeightLabel } from "@/lib/sale-weight-quality";
import { LogOut } from "lucide-react";

export default function AnimalExitStatus({ sortie, naissance, femelle }: { sortie: SortieAffichee; naissance: Date; femelle: boolean }) {
  if (sortie.deces && sortie.date) return <AnimalDeathStatus date={sortie.date} naissance={naissance} femelle={femelle} />;
  const age = sortie.date && sortie.date >= naissance ? formatAgeTerrain(naissance, sortie.date) : null;
  return (
    <span className={`inline-flex max-w-full items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-bold leading-snug sm:text-base ${sortie.deces ? "bg-rose-100 text-rose-950" : "bg-amber-100 text-amber-950"}`}>
      {!sortie.deces && <LogOut aria-hidden="true" size={18} className="mt-0.5 shrink-0" />}
      <span>{sortie.label}{sortie.date ? ` le ${formatDate(sortie.date)}` : sortie.deces || sortie.label.startsWith("Vendu") ? "" : " du troupeau"}{age ? ` · à ${age}` : ""}{!sortie.date && <span className="block text-xs font-medium">Date non renseignée</span>}{sortie.source === "synel" && <span className="block text-xs font-medium">Date déclarée Synel</span>}{sortie.acheteur && <span className="block text-xs font-medium">Acheteur : {sortie.acheteur}</span>}{sortie.poidsFinal && <span className="block text-sm font-bold">{sortie.poidsLot ? lotWeightLabel(sortie.poidsLot) : "Poids de vente"} : {sortie.poidsFinal.kg.toLocaleString("fr-FR")} kg {sortie.poidsFinal.nature}</span>}</span>
    </span>
  );
}
