import type { Habit } from '@/domain/models/Habit'
import type { HabitCompletion } from '@/domain/models/HabitCompletion'
import type { HabitData, HabitRepositoryPort } from '@/domain/Ports/Out/HabitRepositoryPort'
import { applyPending, enqueue, parseQueue, type PendingCompletion } from '@/infrastructure/offline/completionQueue'

// Minimaler Speicher, den localStorage erfüllt; in Tests reicht ein einfaches Objekt
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const OFFLINE_QUEUE_KEY = 'habittracker.pendingCompletions'

// Typische Meldungen, wenn der Browser den Server nicht erreicht (Chrome/Edge, Firefox, Safari)
function isNetworkError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return /failed to fetch|networkerror|network request failed|load failed/i.test(message)
}

// Hängt sich vor einen anderen Adapter (Decorator).
// Haken, die ohne Verbindung gesetzt oder entfernt werden, landen in einer Warteschlange
// und werden nachgeschickt, sobald der Server wieder erreichbar ist (#132, Befund aus #111).
// Alle anderen Aufrufe gehen unverändert an den eigentlichen Adapter.
export class OfflineAwareHabitRepository implements HabitRepositoryPort {
  private listeners = new Set<(pending: number) => void>()
  private flushing: Promise<void> | null = null

  constructor(
    private inner: HabitRepositoryPort,
    private store: KeyValueStore,
    private isOnline: () => boolean
  ) {}

  // ─── Warteschlange ──────────────────────────────────────────────────────
  private readQueue(): PendingCompletion[] {
    return parseQueue(this.store.getItem(OFFLINE_QUEUE_KEY))
  }

  private writeQueue(queue: PendingCompletion[]) {
    this.store.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue))
    for (const listener of this.listeners) listener(queue.length)
  }

  get pendingCount(): number {
    return this.readQueue().length
  }

  onPendingChange(listener: (pending: number) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  // Schickt offene Haken der Reihe nach ab. Ohne Verbindung bricht es ab und behält den Rest.
  // Lehnt der Server einen Eintrag ab, bleibt er liegen und die übrigen werden trotzdem gesendet.
  // Läuft nie doppelt gleichzeitig.
  flush(): Promise<void> {
    if (!this.flushing) {
      this.flushing = this.doFlush().finally(() => { this.flushing = null })
    }
    return this.flushing
  }

  private async doFlush(): Promise<void> {
    const rejected = new Set<string>()
    let entry: PendingCompletion | undefined
    // Nach jedem Senden neu lesen: Währenddessen kann ein Haken dazugekommen oder geändert worden sein
    while (this.isOnline() && (entry = this.readQueue().find(e => !rejected.has(JSON.stringify(e))))) {
      const sent = JSON.stringify(entry)
      try {
        if (entry.completed) await this.inner.completeForDay(entry.habitId, entry.date)
        else await this.inner.uncompleteForDay(entry.habitId, entry.date)
      } catch (err) {
        if (isNetworkError(err)) return
        rejected.add(sent)
        continue
      }
      this.writeQueue(this.readQueue().filter(e => JSON.stringify(e) !== sent))
    }
  }

  private async writeCompletion(habitId: string, date: string, completed: boolean): Promise<void> {
    const queueEntry = () => this.writeQueue(enqueue(this.readQueue(), { habitId, date, completed }))

    // Liegt für diesen Haken schon etwas in der Warteschlange, muss die neue Aktion dahinter,
    // sonst würde ein späteres Nachsenden sie überschreiben
    const alreadyQueued = this.readQueue().some(e => e.habitId === habitId && e.date === date)
    if (!this.isOnline() || alreadyQueued) {
      queueEntry()
      if (this.isOnline()) await this.flush()
      return
    }

    try {
      if (completed) await this.inner.completeForDay(habitId, date)
      else await this.inner.uncompleteForDay(habitId, date)
    } catch (err) {
      if (!this.isOnline() || isNetworkError(err)) {
        queueEntry()
        return
      }
      throw err
    }
  }

  // ─── Haken ──────────────────────────────────────────────────────────────
  completeForDay(habitId: string, date: string): Promise<void> {
    return this.writeCompletion(habitId, date, true)
  }

  uncompleteForDay(habitId: string, date: string): Promise<void> {
    return this.writeCompletion(habitId, date, false)
  }

  // Vor dem Lesen erst nachsenden, danach noch Offenes über das Ergebnis legen
  async getCompletionsForDay(date: string): Promise<HabitCompletion[]> {
    if (this.isOnline()) await this.flush()
    return applyPending(await this.inner.getCompletionsForDay(date), this.readQueue(), date)
  }

  async getAllCompletions(): Promise<HabitCompletion[]> {
    if (this.isOnline()) await this.flush()
    return applyPending(await this.inner.getAllCompletions(), this.readQueue())
  }

  // ─── Unverändert weitergereicht ─────────────────────────────────────────
  findById(id: string): Promise<Habit> { return this.inner.findById(id) }
  findAll(): Promise<Habit[]> { return this.inner.findAll() }
  save(data: HabitData): Promise<Habit> { return this.inner.save(data) }
  update(id: string, data: HabitData): Promise<Habit> { return this.inner.update(id, data) }
  delete(id: string): Promise<void> { return this.inner.delete(id) }
}
