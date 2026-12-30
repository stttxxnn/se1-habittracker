import { defineStore } from 'pinia'
import { computed, inject, ref } from 'vue'
import type { Habit } from '@/domain/models/Habit'
import { HabitCompletion } from '@/domain/models/HabitCompletion'
import type { HabitData } from '@/domain/Ports/Out/HabitRepositoryPort'
import { HABIT_USE_CASES } from '@/compositionRoot'
import { calculateStreak, type StreakResult } from '@/domain/rules/streak'
import { isNetworkError } from '@/domain/rules/networkError'

export const useHabitStore = defineStore('habit', () => {
  const habits = ref<Habit[]>([])
  const habitsCompletionsToday = ref<HabitCompletion[]>([])
  const isLoading = ref<boolean>(false)
  const error = ref<string | null>(null)
  const habitToEdit = ref<Habit | null>(null)

  // Completion state persists across navigation (store survives view unmount)
  const completedHabitIds = ref<Set<string>>(new Set())
  // Tag, zu dem completedHabitIds gehört, und letzter Tag, der vollständig geladen wurde
  let shownDay: string | null = null
  const loadedDay = ref<string | null>(null)

  // Alle Tage, an denen ein Habit abgehakt wurde ('YYYY-MM-DD'), je Habit-ID
  const completedDatesByHabit = ref<Record<string, string[]>>({})

  // Streak je Habit; die Regel selbst liegt in der Domäne (calculateStreak)
  const streaks = computed<Record<string, StreakResult>>(() => {
    const today = new Date()
    const result: Record<string, StreakResult> = {}
    for (const habit of habits.value) {
      result[habit.id] = calculateStreak(habit, completedDatesByHabit.value[habit.id] ?? [], today)
    }
    return result
  })

  // Use Cases kommen aus der Composition Root (main.ts), der Store kennt nur die Ports
  const injectedUseCases = inject(HABIT_USE_CASES)
  if (!injectedUseCases) throw new Error('HabitUseCases wurden nicht bereitgestellt')
  const useCases = injectedUseCases

  // Berechnet den Tagesfortschritt der eingeplanten Gewohnheiten
  function calculateDailyProgress(habitIds: string[]): number {
    return useCases.calculateDailyProgress.execute(
      habitIds,
      Array.from(completedHabitIds.value)
    )
  }

  //
  async function loadHabit(id: string) {
    isLoading.value = true
    error.value = null
    try {
      const habit = await useCases.getHabit.execute(id)
      habits.value = [habit]
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Unbekannter Fehler'
    } finally {
      isLoading.value = false
    }
  }

  async function loadAllHabits() {
    isLoading.value = true
    error.value = null
    try {
      habits.value = await useCases.getAllHabits.execute()
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Fehler beim Laden'
    } finally {
      isLoading.value = false
    }
  }

  // Neues Habit erstellen und direkt in die Liste einfügen
  async function createHabit(data: HabitData) {
    isLoading.value = true
    error.value = null
    try {
      const newHabit = await useCases.createHabit.execute(data)
      habits.value.unshift(newHabit)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Fehler beim Erstellen'
    } finally {
      isLoading.value = false
    }
  }

  // Bestehendes Habit aktualisieren
  async function updateHabit(id: string, data: HabitData) {
    isLoading.value = true
    error.value = null
    try {
      const updated = await useCases.updateHabit.execute(id, data)
      const index = habits.value.findIndex(h => h.id === id)
      if (index !== -1) habits.value[index] = updated
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Fehler beim Bearbeiten'
    } finally {
      isLoading.value = false
    }
  }

  async function deleteHabit(id: string) {
    isLoading.value = true
    error.value = null
    try {
      await useCases.deleteHabit.execute(id)
      habits.value = habits.value.filter(h => h.id !== id)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Fehler beim Löschen'
    } finally {
      isLoading.value = false
    }
  }

  //writting to db
  //TODO: merge complete and uncomplete, move toggleCompletion logic from habitStore to Service
  async function toggleCompletion(habitId: string, date: string, status: boolean) {
    isLoading.value = true
    error.value = null
    let currentService;
    if (status === true) {
      currentService = useCases.completeHabit
    } else if (status === false) {
      currentService = useCases.uncompleteHabit
    } else {
      throw new Error("uncorrect status in toggleCompletion")
      return
    }

    try {
      await currentService.execute(habitId, date)
      updateCompletedDates(habitId, date, status)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Fehler beim Bearbeiten'
    } finally {
      isLoading.value = false
    }

  }

  //loading on app-start
  async function loadCompletionsForToday(date: string) {
    isLoading.value = true
    error.value = null
    try {
      habitsCompletionsToday.value = await useCases.getCompletionsForDay.execute(date)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Fehler beim Laden'
    } finally {
      isLoading.value = false
    }
  }

  // Lädt alle Haken aller Habits, damit die Streaks berechnet werden können.
  // Mit quietWhenOffline bleibt ein Verbindungsfehler ohne Meldung (Hintergrundladen beim Tageswechsel),
  // jeder andere Fehler wird angezeigt. Gibt zurück, ob das Laden geklappt hat.
  async function loadCompletionHistory(quietWhenOffline = false): Promise<boolean> {
    error.value = null
    try {
      const completions = await useCases.getAllCompletions.execute()
      const byHabit: Record<string, string[]> = {}
      for (const c of completions) {
        (byHabit[c.habit_id] ??= []).push(c.completed_date)
      }
      completedDatesByHabit.value = byHabit
      return true
    } catch (err) {
      if (!(quietWhenOffline && isNetworkError(err))) {
        error.value = err instanceof Error ? err.message : 'Fehler beim Laden'
      }
      return false
    }
  }

  // Haken und Streaks gelten je Kalendertag, an einem neuen Tag wird neu geladen
  async function loadDay(date: string) {
    if (date === loadedDay.value) return
    // Nur beim Datumswechsel leeren: Ein erneuter Versuch darf offline gesetzte Haken nicht entfernen
    if (date !== shownDay) {
      completedHabitIds.value = new Set()
      shownDay = date
    }

    // Ein Tageswechsel lädt im Hintergrund: Ohne Verbindung bleibt die Liste bedienbar,
    // beim nächsten Takt wird es erneut versucht
    const isDayChange = loadedDay.value !== null
    if (isDayChange) {
      try {
        habitsCompletionsToday.value = await useCases.getCompletionsForDay.execute(date)
      } catch (err) {
        // Nur ein Verbindungsfehler bleibt still, alles andere (z. B. abgelehnter Key) wird angezeigt
        if (!isNetworkError(err)) error.value = err instanceof Error ? err.message : 'Fehler beim Laden'
        return
      }
    } else {
      await loadCompletionsForToday(date)
      if (error.value) return
    }
    completedHabitIds.value = new Set(habitsCompletionsToday.value.map(c => c.habit_id))

    // Erst wenn alles geladen ist, gilt der Tag als geladen, sonst versucht der nächste Takt es erneut
    if (await loadCompletionHistory(isDayChange)) loadedDay.value = date
  }

  // Hält die Historie nach dem Ab- oder Anhaken aktuell, ohne alles neu zu laden
  function updateCompletedDates(habitId: string, date: string, completed: boolean) {
    const dates = (completedDatesByHabit.value[habitId] ?? []).filter(d => d !== date)
    if (completed) dates.push(date)
    completedDatesByHabit.value = { ...completedDatesByHabit.value, [habitId]: dates }
  }

  // Setzt das Habit das bearbeitet werden soll (vor Navigation zu HabitEditView)
  async function setHabitToEdit(habitId: string) {
    isLoading.value = true
    error.value = null

    try {
        habitToEdit.value = await useCases.getHabit.execute(habitId)
    } catch (err) {
        error.value = err instanceof Error
            ? err.message
            : 'Fehler beim Laden'

        habitToEdit.value = null
    } finally {
        isLoading.value = false
    }
  }
  //function setHabitToEdit(habit: Habit) { habitToEdit.value = habit }
  function clearHabitToEdit() { habitToEdit.value = null }
  //function setHabits(newHabits: Habit[]) { habits.value = newHabits }

  return {
    habits, habitsCompletionsToday,
    isLoading, error, habitToEdit,
    completedHabitIds,
    completedDatesByHabit, streaks,
    calculateDailyProgress,
    loadHabit, loadAllHabits, createHabit,
    updateHabit, deleteHabit,
    toggleCompletion, loadCompletionsForToday, loadCompletionHistory, loadDay,
    setHabitToEdit, clearHabitToEdit// setHabits
  }
})
