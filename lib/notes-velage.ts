export type NoteVelage = { id: string; date: string; notes: string | null; qualificatif: string };

export function precisionsPassees(velages: NoteVelage[], date: string) {
  return velages
    .filter((velage) => velage.qualificatif === "DIFFICILE"
      && velage.date.slice(0, 10) < date && Boolean(velage.notes?.trim()))
    .sort((a, b) => b.date.localeCompare(a.date));
}
