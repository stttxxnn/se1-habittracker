import { describe, it, expect, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createHabitUseCases, HABIT_USE_CASES } from '@/compositionRoot'
import type { HabitRepositoryPort } from '@/domain/Ports/Out/HabitRepositoryPort'
import { useHabitStore } from '@/presentation/stores/habitStore'

const MONDAY = '2026-12-21'
const TUESDAY = '2026-12-22'

function setup() {
  const done: Record<string, string[]> = { [MONDAY]: ['h1'], [TUESDAY]: [] }
  const completion = (habit_id: string, completed_date: string) =>
    ({ id: `${habit_id}-${completed_date}`, habit_id, completed_date, is_completed: true })
  const repo = {
    getCompletionsForDay: vi.fn(async (d: string) => done[d].map(h => completion(h, d))),
    getAllCompletions: vi.fn(async () => [completion('h1', MONDAY)]),
  }

  const app = createApp({})
  const pinia = createPinia()
  app.use(pinia)
  app.provide(HABIT_USE_CASES, createHabitUseCases(repo as unknown as HabitRepositoryPort))
  setActivePinia(pinia)
  return { store: useHabitStore(), repo }
}

describe('habitStore.loadDay', () => {
  it('lädt die Haken des Tages', async () => {
    const { store } = setup()
    await store.loadDay(MONDAY)
    expect([...store.completedHabitIds]).toEqual(['h1'])
  })

  it('lädt am selben Tag nicht erneut', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    await store.loadDay(MONDAY)
    expect(repo.getCompletionsForDay).toHaveBeenCalledTimes(1)
  })

  it('übernimmt am neuen Tag keine Haken vom Vortag', async () => {
    const { store } = setup()
    await store.loadDay(MONDAY)
    await store.loadDay(TUESDAY)
    expect(store.completedHabitIds.size).toBe(0)
  })

  it('versucht es nach einem Ladefehler erneut', async () => {
    const { store, repo } = setup()
    repo.getCompletionsForDay.mockRejectedValueOnce(new Error('Failed to fetch'))
    await store.loadDay(MONDAY)
    expect(store.completedHabitIds.size).toBe(0)
    await store.loadDay(MONDAY)
    expect([...store.completedHabitIds]).toEqual(['h1'])
  })

  it('zeigt beim Tageswechsel ohne Verbindung keinen Fehler und keine Haken vom Vortag', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    repo.getCompletionsForDay.mockRejectedValueOnce(new Error('Failed to fetch'))
    await store.loadDay(TUESDAY)
    expect(store.error).toBeNull()
    expect(store.completedHabitIds.size).toBe(0)
  })

  it('behält einen offline gesetzten Haken, wenn das Laden noch einmal scheitert', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    repo.getCompletionsForDay.mockRejectedValue(new Error('Failed to fetch'))
    await store.loadDay(TUESDAY)
    store.completedHabitIds = new Set(['h2'])
    await store.loadDay(TUESDAY)
    expect([...store.completedHabitIds]).toEqual(['h2'])
  })

  it('lädt den neuen Tag nach, sobald die Verbindung wieder da ist', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    repo.getCompletionsForDay.mockRejectedValueOnce(new Error('Failed to fetch'))
    await store.loadDay(TUESDAY)
    await store.loadDay(TUESDAY)
    expect(repo.getCompletionsForDay).toHaveBeenCalledTimes(3)
  })

  it('zeigt beim Tageswechsel einen Fehler, der keine Verbindungsstörung ist', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    repo.getCompletionsForDay.mockRejectedValueOnce(new Error('Invalid API key'))
    await store.loadDay(TUESDAY)
    expect(store.error).toBe('Invalid API key')
  })

  it('bleibt still, wenn beim Tageswechsel nur die Streaks wegen fehlender Verbindung nicht laden', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    repo.getAllCompletions.mockRejectedValueOnce(new Error('Failed to fetch'))
    await store.loadDay(TUESDAY)
    expect(store.error).toBeNull()
    await store.loadDay(TUESDAY)
    expect(repo.getAllCompletions).toHaveBeenCalledTimes(3)
  })

  it('zeigt beim Tageswechsel einen Fehler der Streaks, der keine Verbindungsstörung ist', async () => {
    const { store, repo } = setup()
    await store.loadDay(MONDAY)
    repo.getAllCompletions.mockRejectedValueOnce(new Error('JWT expired'))
    await store.loadDay(TUESDAY)
    expect(store.error).toBe('JWT expired')
  })
})
