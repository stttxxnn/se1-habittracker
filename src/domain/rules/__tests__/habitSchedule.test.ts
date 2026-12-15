import { describe, it, expect } from 'vitest'
import type { Habit } from '@/domain/models/Habit'
import { isScheduledFor, weekdayOf } from '@/domain/rules/habitSchedule'

// Charakterisierungstests: halten das Verhalten fest, das bisher in HomeView (todayHabits) stand.
// Datumswerte immer mit new Date(jahr, monatIndex, tag) in lokaler Zeit bauen,
// nicht mit '2026-11-02' (würde als UTC gelesen und kann auf einen anderen Tag fallen).
const MONDAY = new Date(2026, 10, 2)    // Montag, 02.11.2026
const TUESDAY = new Date(2026, 10, 3)   // Dienstag, 03.11.2026
const SUNDAY = new Date(2026, 10, 8)    // Sonntag, 08.11.2026

function habit(overrides: Partial<Habit> = {}): Habit {
  return { id: 'h1', title: 'Test-Habit', createdAt: new Date(2026, 0, 1), ...overrides }
}

describe('weekdayOf', () => {
  it('übersetzt JS-Wochentage in Domain-Wochentage', () => {
    expect(weekdayOf(MONDAY)).toBe('monday')
    expect(weekdayOf(TUESDAY)).toBe('tuesday')
  })

  it('übersetzt Sonntag (getDay() = 0) korrekt', () => {
    expect(weekdayOf(SUNDAY)).toBe('sunday')
  })
})

describe('isScheduledFor', () => {
  it('zeigt alte Habits ohne periodicity immer an', () => {
    expect(isScheduledFor(habit(), MONDAY)).toBe(true)
  })

  it('zeigt daily-Habits an jedem Tag an', () => {
    const daily = habit({ periodicity: 'daily' })
    expect(isScheduledFor(daily, MONDAY)).toBe(true)
    expect(isScheduledFor(daily, SUNDAY)).toBe(true)
  })

  it('zeigt weekly-Habits an einem gewählten Wochentag an', () => {
    const weekly = habit({ periodicity: 'weekly', weekdays: ['monday', 'wednesday'] })
    expect(isScheduledFor(weekly, MONDAY)).toBe(true)
  })

  it('blendet weekly-Habits an nicht gewählten Wochentagen aus', () => {
    const weekly = habit({ periodicity: 'weekly', weekdays: ['monday', 'wednesday'] })
    expect(isScheduledFor(weekly, TUESDAY)).toBe(false)
  })

  it('zeigt weekly-Habits am Sonntag an, wenn sunday gewählt ist', () => {
    const weekly = habit({ periodicity: 'weekly', weekdays: ['sunday'] })
    expect(isScheduledFor(weekly, SUNDAY)).toBe(true)
  })

  it('blendet weekly-Habits ohne weekdays immer aus', () => {
    expect(isScheduledFor(habit({ periodicity: 'weekly' }), MONDAY)).toBe(false)
    expect(isScheduledFor(habit({ periodicity: 'weekly', weekdays: [] }), MONDAY)).toBe(false)
  })

  describe('PR-03: Monatliche Gewohnheiten alle 28 Tage', () => {
    const monthly = habit({
      periodicity: 'monthly',
      createdAt: new Date(2026, 2, 31),
    })

    const cases = [
      ['28 Tage vor dem Anlegedatum', new Date(2026, 2, 3), false],
      ['am Anlegedatum', new Date(2026, 2, 31), true],
      ['nach einem Tag', new Date(2026, 3, 1), false],
      ['nach 27 Tagen', new Date(2026, 3, 27), false],
      ['nach 28 Tagen', new Date(2026, 3, 28), true],
      ['nach 29 Tagen', new Date(2026, 3, 29), false],
      ['am Monatsende nach 30 Tagen', new Date(2026, 3, 30), false],
      ['nach 56 Tagen', new Date(2026, 4, 26), true],
    ] as const

    it.each(cases)('%s', (_name, date, expected) => {
      expect(isScheduledFor(monthly, date)).toBe(expected)
    })

    it('berücksichtigt den Februar mit 28 Tagen', () => {
      const monthly = habit({
        periodicity: 'monthly',
        createdAt: new Date(2026, 1, 1),
      })

      expect(isScheduledFor(monthly, new Date(2026, 1, 28))).toBe(false)
      expect(isScheduledFor(monthly, new Date(2026, 2, 1))).toBe(true)
    })

    it('berücksichtigt den Februar im Schaltjahr', () => {
      const monthly = habit({
        periodicity: 'monthly',
        createdAt: new Date(2028, 1, 1),
      })

      expect(isScheduledFor(monthly, new Date(2028, 1, 29))).toBe(true)
      expect(isScheduledFor(monthly, new Date(2028, 2, 1))).toBe(false)
    })
  })
})
