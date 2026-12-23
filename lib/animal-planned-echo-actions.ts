import { ECHO_ACTION_CATEGORY, normEcho } from "./echo-session-extras.ts";

type EchoActionEvent = { id: string; type: string; categorie: string | null; date: Date; resolu: boolean };

export const CANCELLED_ECHO_PREFIX = "Soin prévu annulé : ";
export const CANCELLED_ECHO_LOG = "CANCEL_SOIN_PREVU";

export function isPlannedEchoAction(event: Pick<EchoActionEvent, "categorie" | "type">): boolean {
  if (event.type.startsWith(CANCELLED_ECHO_PREFIX)) return false;
  return event.categorie === ECHO_ACTION_CATEGORY ||
    (event.categorie === "REPRODUCTION" && /a prevoir|a reverifier/.test(normEcho(event.type)));
}

const parisDayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" });
const parisDateFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

// Lire l'échéance réelle de l'événement. Même type/date peuvent correspondre
// à deux événements distincts ; dédupliquer uniquement les identifiants.
export function plannedEchoTerrainActions(events: EchoActionEvent[], today: string) {
  const seen = new Set<string>();
  return events.flatMap(event => {
    if (event.resolu || !isPlannedEchoAction(event) || seen.has(event.id) || !Number.isFinite(event.date.getTime())) return [];
    seen.add(event.id);
    const day = parisDayFormat.format(event.date);
    const priority = day < today ? 0 : day === today ? 1 : 2;
    const dateLabel = parisDateFormat.format(event.date);
    return [{
      key: "action-echo-" + event.id,
      eventId: event.id,
      label: event.type,
      detail: priority === 0 ? "En retard · échéance du " + dateLabel :
        priority === 1 ? "Aujourd’hui · " + dateLabel : "Prévue le " + dateLabel,
      date: event.date,
      priority,
    }];
  }).sort((a,b) => a.priority - b.priority || a.date.getTime() - b.date.getTime());
}
