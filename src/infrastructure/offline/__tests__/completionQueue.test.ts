import { describe, it, expect } from 'vitest'
import type { HabitCompletion } from '@/domain/models/HabitCompletion'
import { applyPending, enqueue, parseQueue, type PendingCompletion } from '@/infrastructure/offline/completionQueue'

function completion(habitId: string, date: string): HabitCompletion {
  return { id: `c-${habitId}-${date}`, habit_id: habitId, completed_date: date, is_completed: true }
}

describe('enqueue', () => {
  it('hängt einen neuen Eintrag an eine leere Warteschlange an', () => {
    expect(enqueue([], { habitId: 'h1', date: '2026-12-11', completed: true })).toEqual([
      { habitId: 'h1', date: '2026-12-11', completed: true },
    ])
  })

  it('ersetzt einen Eintrag für dasselbe Habit am selben Tag (nur der letzte zählt)', () => {
    const queue = enqueue([], { habitId: 'h1', date: '2026-12-11', completed: true })
    expect(enqueue(queue, { habitId: 'h1', date: '2026-12-11', completed: false })).toEqual([
      { habitId: 'h1', date: '2026-12-11', completed: false },
    ])
  })

  it('behält Einträge für andere Tage oder andere Habits', () => {
    let queue: PendingCompletion[] = []
    queue = enqueue(queue, { habitId: 'h1', date: '2026-12-10', completed: true })
    queue = enqueue(queue, { habitId: 'h2', date: '2026-12-11', completed: true })
    queue = enqueue(queue, { habitId: 'h1', date: '2026-12-11', completed: true })
    expect(queue).toHaveLength(3)
  })

  it('verändert die übergebene Warteschlange nicht', () => {
    const queue: PendingCompletion[] = []
    enqueue(queue, { habitId: 'h1', date: '2026-12-11', completed: true })
    expect(queue).toEqual([])
  })
})

describe('applyPending', () => {
  it('gibt die Server-Daten unverändert zurück, wenn nichts offen ist', () => {
    const server = [completion('h1', '2026-12-11')]
    expect(applyPending(server, [])).toBe(server)
  })

  it('ergänzt einen offline gesetzten Haken', () => {
    const result = applyPending([], [{ habitId: 'h1', date: '2026-12-11', completed: true }])
    expect(result.map(c => [c.habit_id, c.completed_date, c.is_completed])).toEqual([['h1', '2026-12-11', true]])
  })

  it('entfernt einen Haken, der offline abgewählt wurde', () => {
    const server = [completion('h1', '2026-12-11'), completion('h2', '2026-12-11')]
    const result = applyPending(server, [{ habitId: 'h1', date: '2026-12-11', completed: false }])
    expect(result.map(c => c.habit_id)).toEqual(['h2'])
  })

  it('verdoppelt einen Haken nicht, den der Server schon kennt', () => {
    const server = [completion('h1', '2026-12-11')]
    const result = applyPending(server, [{ habitId: 'h1', date: '2026-12-11', completed: true }])
    expect(result).toHaveLength(1)
  })

  it('berücksichtigt mit onlyDate nur Einträge dieses Tages', () => {
    const queue: PendingCompletion[] = [
      { habitId: 'h1', date: '2026-12-10', completed: true },
      { habitId: 'h2', date: '2026-12-11', completed: true },
    ]
    expect(applyPending([], queue, '2026-12-11').map(c => c.habit_id)).toEqual(['h2'])
  })
})

describe('parseQueue', () => {
  it('liest eine gespeicherte Warteschlange', () => {
    const raw = JSON.stringify([{ habitId: 'h1', date: '2026-12-11', completed: true }])
    expect(parseQueue(raw)).toEqual([{ habitId: 'h1', date: '2026-12-11', completed: true }])
  })

  it.each([
    ['nichts gespeichert', null],
    ['leerer Text', ''],
    ['kein JSON', '{kaputt'],
    ['kein Array', '{"habitId":"h1"}'],
  ])('ergibt bei %s eine leere Liste', (_name, raw) => {
    expect(parseQueue(raw)).toEqual([])
  })

  it('überspringt unvollständige Einträge', () => {
    const raw = JSON.stringify([{ habitId: 'h1' }, { habitId: 'h2', date: '2026-12-11', completed: false }])
    expect(parseQueue(raw)).toEqual([{ habitId: 'h2', date: '2026-12-11', completed: false }])
  })
})
