import { differenceInCalendarDays } from "date-fns";

type ReproAnimal = {
  nutrav: string;
  categorie: string | null;
  estGenisse: boolean;
  etat: string;
  dernierVelage: string | null;
  derniereSaillie: string | null;
  aEchographier: boolean;
};

const parisDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
});

function dayInParis(date: Date) {
  const parts = parisDay.formatToParts(date);
  const number = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return new Date(number("year"), number("month") - 1, number("day"), 12);
}

export function buildSaillieFollowUp<T extends ReproAnimal>(animals: T[], now: Date, restDays: number) {
  const late: { animal: T; daysLate: number; calved: string }[] = [];
  const review: { animal: T; reason: string }[] = [];
  const heifers: T[] = [];
  const today = dayInParis(now);
  const objective = Number.isFinite(restDays) && restDays >= 1 ? Math.round(restDays) : null;

  for (const animal of animals) {
    if (animal.categorie === "A_ENGRAISSER" || animal.categorie === "ENGRAISSEMENT") continue;
    if (animal.etat === "VERT" || animal.etat === "ROSE" || animal.etat === "REPOS") continue;
    if (animal.derniereSaillie) {
      if (animal.etat === "ROUGE") review.push({ animal, reason: "Saillie ou IA déjà notée, statut « Vide »" });
      continue;
    }
    const calved = animal.dernierVelage;
    if (!calved && animal.estGenisse) {
      heifers.push(animal);
      continue;
    }
    const calvedAt = calved ? new Date(calved) : null;
    if (!calved || !calvedAt || !Number.isFinite(calvedAt.getTime())) {
      review.push({ animal, reason: "Date du dernier vêlage manquante" });
      continue;
    }
    const elapsed = differenceInCalendarDays(today, dayInParis(calvedAt));
    if (elapsed < 0 || objective === null) {
      review.push({ animal, reason: elapsed < 0 ? "Date de vêlage à contrôler" : "Délai après vêlage à vérifier" });
    } else if (elapsed > objective) {
      if (animal.etat !== "ROUGE" || animal.aEchographier) {
        review.push({ animal, reason: "Statut repro ou demande d’échographie à vérifier" });
      } else {
        late.push({ animal, daysLate: elapsed - objective, calved });
      }
    }
  }

  late.sort((a, b) => b.daysLate - a.daysLate || a.animal.nutrav.localeCompare(b.animal.nutrav));
  return { late, review, heifers, objective };
}
