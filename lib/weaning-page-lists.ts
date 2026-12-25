import type { WeaningDryOffCandidate } from "./weaning-dry-off";

export type WeaningHistoryRow = {
  id: string;
  nutrav: string;
  nobovi: string | null;
  birthDate: string;
  weaningDate: string;
  ageWeaningDays: number;
  recent: boolean;
  motherNutrav: string | null;
  motherName: string | null;
};
export type DryOffHistoryRow = {
  id: string;
  nutrav: string;
  nobovi: string | null;
  dryOffDate: string;
};
type DoneRow =
  | { kind: "candidate"; id: string; date: string; candidate: WeaningDryOffCandidate }
  | { kind: "history"; id: string; date: string; history: WeaningHistoryRow };

export function weaningPageLists(candidates: WeaningDryOffCandidate[], history: WeaningHistoryRow[]) {
  // A calf has a single operational identity. The reversible row takes priority;
  // after undo, a pending row also takes priority over an old history snapshot.
  const operational = new Map(candidates.map(candidate => [candidate.calf.id, candidate]));
  const knownHistory = new Map(history.map(row => [row.id, row]));
  const now: WeaningDryOffCandidate[] = [];
  const soon: WeaningDryOffCandidate[] = [];
  const done: DoneRow[] = [];
  for (const candidate of operational.values()) {
    if (candidate.recentlyWeaned) {
      const knownDate = candidate.calf.weaningDate ?? knownHistory.get(candidate.calf.id)?.weaningDate;
      const date = knownDate ?? (candidate.reversibleUntil
        ? new Date(new Date(candidate.reversibleUntil).getTime() - 12 * 60 * 60 * 1000).toISOString()
        : "");
      done.push({kind:"candidate",id:candidate.calf.id,date,candidate});
    } else if (candidate.needsWeaning) {
      (candidate.window === "NOW" ? now : soon).push(candidate);
    }
  }
  for (const row of knownHistory.values()) {
    if (!operational.has(row.id)) done.push({kind:"history",id:row.id,date:row.weaningDate,history:row});
  }
  done.sort((a,b) => b.date.localeCompare(a.date));
  return {now,soon,done};
}
