/** Durées de lecture rapide : mois de 30 jours, dès le trentième jour. */
export function formatCockpitDuration(days: number | null): string | null {
  if (days === null || !Number.isFinite(days)) return null;
  const elapsed = Math.max(0, Math.floor(days));
  if (elapsed < 30) return `${elapsed} j`;
  const months = Math.floor(elapsed / 30);
  const remaining = elapsed % 30;
  return `${months} mois${remaining ? ` ${remaining} j` : ""}`;
}

/** Ne pas confondre absence d'enregistrement et absence d'examen réel. */
export function cockpitEchoLabel(date: string | null, result: string | null): string {
  if (!date) return "Écho non renseignée";
  const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" }).format(new Date(date));
  const outcome = result === "PLEINE" ? "Pleine" : result === "VIDE" ? "Vide" : "Réalisée";
  return `${outcome} · ${shortDate}`;
}
