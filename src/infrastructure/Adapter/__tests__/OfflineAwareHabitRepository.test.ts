import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { HabitRepositoryPort } from '@/domain/Ports/Out/HabitRepositoryPort'
import type { HabitCompletion } from '@/domain/models/HabitCompletion'
import {
  OfflineAwareHabitRepository,
  OFFLINE_QUEUE_KEY,
  type KeyValueStore,
} from '@/infrastructure/Adapter/OfflineAwareHabitRepository'

const DAY = '2026-12-11'

// Gefälschter Server: merkt sich Haken und kann „nicht erreichbar“ spielen
function fakeServer() {
  const done = new Set<string>()
  const state = { reachable: true }
  const key = (h: string, d: string) => `${h}|${d}`
  const offline = () => { throw new TypeError('Failed to fetch') }

  const repo = {
    completeForDay: vi.fn(async (h: string, d: string) => { if (!state.reachable) offline(); done.add(key(h, d)) }),
    uncompleteForDay: vi.fn(async (h: string, d: string) => { if (!state.reachable) offline(); done.delete(key(h, d)) }),
    getCompletionsForDay: vi.fn(async (d: string): Promise<HabitCompletion[]> =>
      [...done].map(k => k.split('|')).filter(([, day]) => day === d)
        .map(([h, day]) => ({ id: key(h, day), habit_id: h, completed_date: day, is_completed: true }))),
    getAllCompletions: vi.fn(async (): Promise<HabitCompletion[]> =>
      [...done].map(k => k.split('|')).map(([h, day]) => ({ id: key(h, day), habit_id: h, completed_date: day, is_completed: true }))),
    findById: vi.fn(), findAll: vi.fn(), save: vi.fn(), update: vi.fn(), delete: vi.fn(),
  }
  return { repo: repo as unknown as HabitRepositoryPort & typeof repo, done, state }
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v) } }
}

describe('OfflineAwareHabitRepository', () => {
  let server: ReturnType<typeof fakeServer>
  let store: ReturnType<typeof memoryStore>
  let online: boolean
  let repo: OfflineAwareHabitRepository

  beforeEach(() => {
    server = fakeServer()
    store = memoryStore()
    online = true
    repo = new OfflineAwareHabitRepository(server.repo, store, () => online)
  })

  it('schreibt online direkt zum Server und legt nichts in die Warteschlange', async () => {
    await repo.completeForDay('h1', DAY)
    expect(server.done.has(`h1|${DAY}`)).toBe(true)
    expect(repo.pendingCount).toBe(0)
  })

  it('merkt sich einen offline gesetzten Haken, statt einen Fehler zu werfen', async () => {
    online = false
    server.state.reachable = false
    await expect(repo.completeForDay('h1', DAY)).resolves.toBeUndefined()
    expect(repo.pendingCount).toBe(1)
    expect(server.repo.completeForDay).not.toHaveBeenCalled()
  })

  it('speichert die Warteschlange im Browser-Speicher (übersteht Neuladen)', async () => {
    online = false
    await repo.completeForDay('h1', DAY)
    const reloaded = new OfflineAwareHabitRepository(server.repo, store, () => online)
    expect(reloaded.pendingCount).toBe(1)
    expect(store.data.has(OFFLINE_QUEUE_KEY)).toBe(true)
  })

  it('schickt offene Haken nach, sobald wieder Verbindung besteht', async () => {
    online = false
    await repo.completeForDay('h1', DAY)
    online = true
    await repo.flush()
    expect(server.done.has(`h1|${DAY}`)).toBe(true)
    expect(repo.pendingCount).toBe(0)
  })

  it('fängt einen Netzwerkfehler ab, obwohl der Browser sich für online hält', async () => {
    server.state.reachable = false
    await repo.completeForDay('h1', DAY)
    expect(repo.pendingCount).toBe(1)
  })

  it('reicht andere Fehler (z. B. von der Datenbank) weiter', async () => {
    server.repo.completeForDay.mockRejectedValueOnce(new Error('duplicate key value'))
    await expect(repo.completeForDay('h1', DAY)).rejects.toThrow('duplicate key value')
    expect(repo.pendingCount).toBe(0)
  })

  it('behält offene Haken, wenn das Nachsenden scheitert', async () => {
    online = false
    await repo.completeForDay('h1', DAY)
    online = true
    server.state.reachable = false
    await repo.flush()
    expect(repo.pendingCount).toBe(1)
  })

  it('offline abhaken und wieder abwählen ergibt am Ende „nicht erledigt“', async () => {
    server.done.add(`h1|${DAY}`)
    online = false
    await repo.uncompleteForDay('h1', DAY)
    await repo.completeForDay('h1', DAY)
    await repo.uncompleteForDay('h1', DAY)
    expect(repo.pendingCount).toBe(1)
    online = true
    await repo.flush()
    expect(server.done.has(`h1|${DAY}`)).toBe(false)
  })

  it('zeigt offline gesetzte Haken beim Lesen der Tagesliste mit an', async () => {
    online = false
    await repo.completeForDay('h1', DAY)
    const result = await repo.getCompletionsForDay(DAY)
    expect(result.map(c => c.habit_id)).toEqual(['h1'])
  })

  it('sendet vor dem Lesen erst nach, wenn wieder online', async () => {
    online = false
    await repo.completeForDay('h1', DAY)
    online = true
    const result = await repo.getAllCompletions()
    expect(server.repo.completeForDay).toHaveBeenCalledWith('h1', DAY)
    expect(result.map(c => c.habit_id)).toEqual(['h1'])
    expect(repo.pendingCount).toBe(0)
  })

  it('sendet die übrigen Haken weiter, wenn ein Eintrag dauerhaft scheitert', async () => {
    online = false
    await repo.completeForDay('geloescht', DAY)
    await repo.completeForDay('h2', DAY)
    server.repo.completeForDay.mockRejectedValueOnce(new Error('violates foreign key constraint'))
    online = true
    await repo.flush()
    expect(server.done.has(`h2|${DAY}`)).toBe(true)
    expect(repo.pendingCount).toBe(1)
  })

  it('sendet auch eine Änderung, die während des Nachsendens dazukommt', async () => {
    online = false
    await repo.completeForDay('h1', DAY)
    let secondAction: Promise<void> = Promise.resolve()
    server.repo.completeForDay.mockImplementationOnce(async (h: string, d: string) => {
      await Promise.resolve()
      secondAction = repo.uncompleteForDay(h, d)
      server.done.add(`${h}|${d}`)
    })
    online = true
    await repo.flush()
    await secondAction
    expect(server.done.has(`h1|${DAY}`)).toBe(false)
    expect(repo.pendingCount).toBe(0)
  })

  it('meldet Änderungen an der Anzahl offener Haken', async () => {
    const counts: number[] = []
    repo.onPendingChange(n => counts.push(n))
    online = false
    await repo.completeForDay('h1', DAY)
    online = true
    await repo.flush()
    expect(counts).toEqual([1, 0])
  })
})
