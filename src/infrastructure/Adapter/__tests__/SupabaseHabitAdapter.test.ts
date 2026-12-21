import { describe, it, expect, vi, beforeEach } from 'vitest'
import { SupabaseHabitAdapter } from '../SupabaseHabitAdapter'

// Ersatz für den Supabase-Client: liefert wie der Server höchstens `limit` Zeilen je Anfrage
const server = vi.hoisted(() => ({ rows: [] as object[], limit: 1000, requests: 0 }))

vi.mock('../../supabase/supabaseClient', () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    range: async (from: number, to: number) => {
      server.requests++
      const data = server.rows.slice(from, Math.min(to + 1, from + server.limit))
      return { data, error: null, count: server.rows.length }
    },
    // ohne range() greift nur das Limit des Servers
    then: (resolve: (result: object) => void) =>
      resolve({ data: server.rows.slice(0, server.limit), error: null }),
  }
  return { supabase: { from: () => query } }
})

function completions(amount: number) {
  return Array.from({ length: amount }, (_, i) => ({
    id: `c${i}`, habit_id: 'h1', completed_date: '2026-12-21', is_completed: true,
  }))
}

describe('SupabaseHabitAdapter.getAllCompletions', () => {
  beforeEach(() => {
    server.limit = 1000
    server.requests = 0
  })

  it('lädt auch Haken über die ersten 1000 hinaus', async () => {
    server.rows = completions(2500)
    const result = await new SupabaseHabitAdapter().getAllCompletions()
    expect(result).toHaveLength(2500)
    expect(result[2499].id).toBe('c2499')
  })

  it('lädt vollständig, wenn der Server weniger Zeilen je Anfrage liefert', async () => {
    server.rows = completions(250)
    server.limit = 100
    expect(await new SupabaseHabitAdapter().getAllCompletions()).toHaveLength(250)
  })

  it('braucht bei wenigen Haken nur eine Anfrage', async () => {
    server.rows = completions(45)
    await new SupabaseHabitAdapter().getAllCompletions()
    expect(server.requests).toBe(1)
  })

  it('liefert ohne Haken eine leere Liste', async () => {
    server.rows = []
    expect(await new SupabaseHabitAdapter().getAllCompletions()).toEqual([])
  })
})
