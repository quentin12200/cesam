"use client";

import { Moon, Sun, Sunrise } from "lucide-react";
import { useUserPreferences } from "@/components/UserPreferencesProvider";

const EN_LETTRES = ["Zéro", "Une", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit", "Neuf", "Dix"];

function nombre(n: number) {
  return EN_LETTRES[n] ?? String(n);
}

function choses(n: number) {
  return `${nombre(n)} chose${n > 1 ? "s" : ""}`;
}

/** Phrase d'accueil : dit ce qui compte aujourd'hui, sans dramatiser. */
export function resumeJournee(aujourdhui: number, semaine: number) {
  if (aujourdhui === 0 && semaine === 0) return "Rien de prévu pour l'instant. Le troupeau est à jour.";
  if (aujourdhui === 0) return `Rien qui presse aujourd'hui. ${choses(semaine)} à prévoir cette semaine.`;
  const debut = `${choses(aujourdhui)} à voir aujourd'hui.`;
  return semaine > 0 ? `${debut} Le reste peut attendre.` : debut;
}

const parisHeure = new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: "Europe/Paris" });
const parisDate = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });

export default function AccueilBonjour({ aujourdhui, semaine }: { aujourdhui: number; semaine: number }) {
  const { profile, ready } = useUserPreferences();
  const now = new Date();
  const heure = Number(parisHeure.format(now));
  const salut = heure >= 18 ? "Bonsoir" : "Bonjour";
  const Icone = heure < 10 ? Sunrise : heure >= 18 ? Moon : Sun;
  const date = parisDate.format(now);

  return (
    <section
      data-layout-fixed
      className="flex items-start gap-3 rounded-3xl bg-gradient-to-br from-green-700 to-green-800 px-4 py-4 text-white shadow"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15">
        <Icone size={24} className="text-amber-200" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium capitalize text-green-100" suppressHydrationWarning>{date}</p>
        <h2 className="text-xl font-black" suppressHydrationWarning>
          {salut}
          {ready && profile ? ` ${profile}` : ""}&nbsp;!
        </h2>
        <p className="mt-0.5 text-sm text-green-50">{resumeJournee(aujourdhui, semaine)}</p>
      </div>
    </section>
  );
}
