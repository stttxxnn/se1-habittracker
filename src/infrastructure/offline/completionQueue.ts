import type { HabitCompletion } from '@/domain/models/HabitCompletion'

// Ein Haken, der offline gesetzt oder entfernt wurde und noch nach Supabase muss
export type PendingCompletion = {
  habitId: string
  date: string // 'YYYY-MM-DD'
  completed: boolean
}

function sameEntry(a: PendingCompletion, b: PendingCompletion): boolean {
  return a.habitId === b.habitId && a.date === b.date
}

// Neuen Eintrag anhängen. Gibt es für Habit und Tag schon einen, zählt nur der letzte:
// offline abhaken und wieder abwählen ergibt also genau einen Eintrag „nicht erledigt“.
export function enqueue(queue: PendingCompletion[], entry: PendingCompletion): PendingCompletion[] {
  return [...queue.filter(e => !sameEntry(e, entry)), entry]
}

// Legt die noch nicht übertragenen Haken über die Daten vom Server,
// damit die Anzeige bis zur Synchronisation stimmt.
// Mit `onlyDate` werden nur Einträge dieses Tages berücksichtigt (Tagesansicht).
export function applyPending(
  completions: HabitCompletion[],
  queue: PendingCompletion[],
  onlyDate?: string
): HabitCompletion[] {
  const relevant = onlyDate ? queue.filter(e => e.date === onlyDate) : queue
  if (relevant.length === 0) return completions

  const isOverridden = (c: HabitCompletion) =>
    relevant.some(e => e.habitId === c.habit_id && e.date === c.completed_date)

  const added: HabitCompletion[] = relevant
    .filter(e => e.completed)
    .map(e => ({
      id: `offline-${e.habitId}-${e.date}`,
      habit_id: e.habitId,
      completed_date: e.date,
      is_completed: true,
    }))

  return [...completions.filter(c => !isOverridden(c)), ...added]
}

// Liest die Warteschlange robust: kaputter oder fremder Inhalt ergibt eine leere Liste
export function parseQueue(raw: string | null): PendingCompletion[] {
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.filter(
      (e): e is PendingCompletion =>
        typeof e?.habitId === 'string' && typeof e?.date === 'string' && typeof e?.completed === 'boolean'
    )
  } catch {
    return []
  }
}
