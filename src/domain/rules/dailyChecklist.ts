// Fachliche Regel: Ist die Tages-Checkliste komplett abgehakt?
// Reine Funktion ohne Vue, Store oder Datenbank, dadurch mit festen Daten testbar.

// Ein Tag ohne eingeplante Habits gilt nicht als „alles erledigt“,
// sonst würde die Startseite bei leerer Liste gratulieren.
export function isDayComplete(scheduledIds: string[], completedIds: ReadonlySet<string>): boolean {
  if (scheduledIds.length === 0) return false
  return scheduledIds.every(id => completedIds.has(id))
}
