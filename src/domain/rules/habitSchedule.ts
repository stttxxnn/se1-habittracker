import type { Habit, Weekday } from '@/domain/models/Habit'

// Fachliche Regel: An welchem Tag ist ein Habit eingeplant?
// Reine Funktionen ohne Vue, Store oder Datenbank, dadurch mit festen Daten testbar.

// JS getDay(): 0 = Sonntag, 1 = Montag, ..., 6 = Samstag
const JS_DAY_TO_WEEKDAY: Record<number, Weekday> = {
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
}

// Wochentag eines Datums als Domain-Typ (lokale Zeit)
export function weekdayOf(date: Date): Weekday {
  return JS_DAY_TO_WEEKDAY[date.getDay()]
}

// Lokalen Kalendertag in eine fortlaufende Tagesnummer umrechnen.
// So haben Uhrzeit und Zeitumstellungen keinen Einfluss auf die Berechnung.
function calendarDayNumber(date: Date): number {
  return Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ) / 86_400_000
}

// Ist das Habit an diesem Datum eingeplant?
export function isScheduledFor(habit: Habit, date: Date): boolean {
  // Pausierte Habits erscheinen nie in der Tagesübersicht, unabhängig von periodicity (#128)
  if (habit.status === 'paused') return false

  const p = habit.periodicity

  // Kein periodicity-Feld (alte Habits ohne Migration): immer anzeigen
  if (!p) return true

  if (p === 'daily') return true

  if (p === 'weekly') {
    // Nur an den gespeicherten Wochentagen
    return (habit.weekdays ?? []).includes(weekdayOf(date))
  }

  if (p === 'monthly') {
    // Monatliche Gewohnheiten alle 28 Tage ab dem Anlegedatum anzeigen
    const days = calendarDayNumber(date) - calendarDayNumber(habit.createdAt)

    return days >= 0 && days % 28 === 0
  }

  return true
}

// Ist das Habit aktiv (nicht pausiert)? Für Statistiken, unabhängig vom Datum.
export function isActive(habit: Habit): boolean {
  return habit.status !== 'paused'
}
