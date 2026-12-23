"use client";

import Link from "next/link";
import { Eye } from "lucide-react";
import { useReproductionModal } from "@/app/components/ReproductionModalProvider";

interface Props {
  animalId: string;
  animalNumber: string;
  animalName?: string | null;
  heatDate: string;
  day: number;
  hasBreedingAfterHeat: boolean;
  variant: "animal" | "home";
  simulation?: boolean;
  onHide?: () => void;
  compact?: boolean;
}

export default function HeatReturnReminder({
  animalId,
  animalNumber,
  animalName,
  heatDate,
  day,
  hasBreedingAfterHeat,
  variant,
  simulation = false,
  onHide,
  compact = variant === "animal",
}: Props) {
  const { openReproductionModal } = useReproductionModal();
  if (simulation) return null;

  const animalLabel = `${animalNumber}${animalName ? ` — ${animalName}` : ""}`;
  const formattedHeatDate = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Paris",
  }).format(new Date(heatDate));

  const openHeatForm = () => {
    openReproductionModal({
      action: "chaleur",
      animals: [{ id: animalId, nutrav: animalNumber, nom: animalName }],
    });
  };

  if (compact) return (
    <section aria-label="Surveillance du retour en chaleur" className={`rounded-xl border border-amber-100 bg-white p-2 flex flex-wrap items-center gap-2 ${variant==="animal"?"mx-3 mt-2 shadow-sm":""}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800"><Eye size={19}/></span>
      {variant==="animal"?<div className="min-w-0 flex-1"><p className="font-bold text-sm text-slate-900">{hasBreedingAfterHeat?"Retour après saillie/IA":"Chaleur possible"}</p><p className="text-xs font-medium text-amber-900">J{day} · Chaleur du {formattedHeatDate}</p></div>:<Link href={`/troupeau/${encodeURIComponent(animalNumber)}`} className="min-w-0 flex-1"><p className="font-bold text-sm text-slate-900">{animalLabel}</p><p className="text-xs font-medium text-amber-900">{hasBreedingAfterHeat?'Retour après saillie/IA':'Chaleur possible'} · J{day}</p><p className="text-[11px] text-slate-600">Chaleur du {formattedHeatDate}</p></Link>}
      <div className="flex gap-1"><button type="button" onClick={openHeatForm} className="min-h-11 rounded-lg bg-[#1f4d45] px-3 text-xs font-bold text-white">+ Chaleur</button>{onHide&&<button type="button" onClick={onHide} aria-label={`Masquer le rappel pour ${animalLabel}`} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-slate-600">Masquer</button>}</div>
    </section>
  );
  return (
    <section
      aria-label="Surveillance du retour en chaleur"
      className={`rounded-xl border border-amber-200 bg-amber-50 p-3 ${variant === "animal" ? "mx-3 mt-2" : ""}`}
    >
      <div className="flex items-start gap-2.5">
        <Eye size={18} className="mt-0.5 shrink-0 text-amber-700" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-amber-950">
            {hasBreedingAfterHeat ? "Retour en chaleur à surveiller" : "Nouvelle chaleur possible"}
          </p>
          <p className="mt-0.5 text-xs text-amber-900">
            {hasBreedingAfterHeat
              ? `${animalLabel} a été saillie ou inséminée après cette chaleur. Une nouvelle chaleur peut indiquer que la fécondation n’a pas fonctionné.`
              : `Surveiller ${animalLabel} pour détecter un éventuel retour en chaleur.`}
          </p>
          <p className="mt-1 text-xs font-semibold text-amber-800">
            Chaleur du {formattedHeatDate} · J{day} après la chaleur
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openHeatForm}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-amber-700 px-3 text-sm font-semibold text-white hover:bg-amber-800"
            >
              Enregistrer une chaleur
            </button>
            {onHide && (
              <button
                type="button"
                onClick={onHide}
                aria-label={`Masquer le rappel pour ${animalLabel}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 text-sm font-semibold text-amber-900"
              >
                Masquer
              </button>
            )}
            {variant === "home" && (
              <Link
                href={`/troupeau/${encodeURIComponent(animalNumber)}`}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 text-sm font-semibold text-amber-900"
              >
                Voir la fiche
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
