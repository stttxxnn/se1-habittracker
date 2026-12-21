<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import labels from '@/presentation/locales/en.json'
import { useHabitStore } from '@/presentation/stores/habitStore'
import { storeToRefs } from 'pinia'
import BottomNav from '@/presentation/components/BottomNav.vue'
import DailyProgress from '@/presentation/components/DailyProgress.vue'
import { isScheduledFor, isActive } from '@/domain/rules/habitSchedule'
import { toIsoDate } from '@/domain/rules/calendarDay'
import { isDayComplete } from '@/domain/rules/dailyChecklist'

defineProps<{ currentView: string }>()
const emit = defineEmits<{ changeView: [view: string] }>()

type WeekDay = { id: number; label: string; dayIndex: number }
type User = { id: number; name: string }
type HomeStats = { streakDays: number; habitsCount: number; vicesCount: number }

const habitStore = useHabitStore()
// storeToRefs preserves the Ref wrapper — without it, Pinia/reactive() auto-unwraps
// refs to their raw value, making .value undefined and breaking .has() calls
const { completedHabitIds } = storeToRefs(habitStore)

// ─── Timeline-Hilfsfunktionen ──────────────────────────────────────────────

function normalizeTime(time: string): string { return time.slice(0, 5) }

function timeToMinutes(time: string): number {
  const [h, m] = normalizeTime(time).split(':').map(Number)
  return h * 60 + m
}

function minutesToPercent(minutes: number): number {
  return (minutes / 1440) * 100
}

function parseDuration(raw: number | string | undefined | null): number {
  if (raw === undefined || raw === null) return 0
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.includes(':')) {
    const parts = raw.split(':').map(Number)
    return parts[0] * 60 + (parts[1] ?? 0)
  }
  const n = Number(raw)
  return isNaN(n) ? 0 : n
}

const MIN_BLOCK_WIDTH_PERCENT = 2

function formatTimeRange(time: string, duration: number | string): string {
  const dur = parseDuration(duration)
  const startMin = timeToMinutes(time)
  const endMin = startMin + dur
  const endH = Math.floor(endMin / 60) % 24
  const endM = endMin % 60
  return `${normalizeTime(time)} – ${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`
}

const timelineLabels = [
  { text: '00:00', percent: 0 },
  { text: '08:00', percent: (8 / 24) * 100 },
  { text: '16:00', percent: (16 / 24) * 100 },
  { text: '24:00', percent: 100 },
]

// ─── Wochenleiste ─────────────────────────────────────────────────────────
const now = ref<Date>(new Date())
const selectedDayIndex = ref<number>(now.value.getDay())

function selectDay(dayIndex: number) {
  selectedDayIndex.value = dayIndex
  // CalendarView is not yet implemented — selection only highlights the chosen day
}

// ─── Habit-Filter: nur Habits für den heutigen Tag ──────────────────────────
// Die fachliche Regel liegt in der Domäne (isScheduledFor), die View ruft sie nur auf
const todayHabits = computed(() =>
  habitStore.habits.filter(habit => isScheduledFor(habit, now.value))
)

// Anzahl der heute erledigten und eingeplanten Gewohnheiten
const completedToday = computed(() =>
  todayHabits.value.filter(habit =>
    completedHabitIds.value.has(habit.id)
  ).length
)

// Tagesfortschritt in Prozent
const dailyProgressPercent = computed(() =>
  habitStore.calculateDailyProgress(
    todayHabits.value.map(habit => habit.id)
  )
)

// ─── Timeline-Blöcke ──────────────────────────────────────────────────────
const timelineBlocks = computed(() =>
  todayHabits.value
    .filter(h => h.scheduledTime && h.duration != null)
    .map(h => {
      const dur = parseDuration(h.duration)
      const startMin = timeToMinutes(h.scheduledTime!)
      const leftPct = minutesToPercent(startMin)
      const widthPct = Math.max(minutesToPercent(dur), MIN_BLOCK_WIDTH_PERCENT)
      return {
        id: h.id,
        label: h.title,
        color: h.color ?? '#7437d8',
        left: Math.min(leftPct, 100 - MIN_BLOCK_WIDTH_PERCENT),
        width: widthPct
      }
    })
)

// ─── Checkbox & Completion ────────────────────────────────────────────────
function isHabitDone(id: string) { return completedHabitIds.value.has(id) }

// Erneutes Antippen eines erledigten Habits fragt erst nach (#11)
const undoCandidateId = ref<string | null>(null)

function onCheckboxChange(id: string, event: Event) {
  if (isHabitDone(id)) {
    // Der Browser hat den Haken schon entfernt; bis zur Bestätigung bleibt er gesetzt
    ;(event.target as HTMLInputElement).checked = true
    undoCandidateId.value = id
    return
  }
  completeHabit(id)
}

function confirmUndo() {
  const id = undoCandidateId.value
  undoCandidateId.value = null
  if (id !== null) uncompleteHabit(id)
}

function cancelUndo() {
  undoCandidateId.value = null
}

// TODO:
// move logik into toggleCompletion
async function completeHabit(id: string) {
  // Lokaler Kalendertag; toISOString() wäre UTC und kurz nach Mitternacht der Vortag
  const today = toIsoDate(new Date())
  const streakBefore = currentStreakOf(id)
  completedHabitIds.value = new Set(completedHabitIds.value).add(id)
  await habitStore.toggleCompletion(id, today, true)
  // Toast nur, wenn das Speichern geklappt hat und die Streak wirklich gewachsen ist
  if (!habitStore.error && currentStreakOf(id) > streakBefore) showStreakToast(currentStreakOf(id))
}

function uncompleteHabit(id: string) {
  const today = toIsoDate(new Date())
  const updated = new Set(completedHabitIds.value)
  updated.delete(id)
  completedHabitIds.value = updated
  streakToast.value = null
  habitStore.toggleCompletion(id, today, false)
}

// ─── Feedback: Streak-Toast und „alles erledigt“ ──────────────────────────
const STREAK_TOAST_MS = 2500
const streakToast = ref<number | null>(null)
let streakToastTimer: number | undefined

function showStreakToast(newStreak: number) {
  streakToast.value = newStreak
  if (streakToastTimer !== undefined) clearTimeout(streakToastTimer)
  streakToastTimer = window.setTimeout(() => { streakToast.value = null }, STREAK_TOAST_MS)
}

const allDoneToday = computed(() =>
  isDayComplete(todayHabits.value.map(h => h.id), completedHabitIds.value)
)

// ─── Streak ───────────────────────────────────────────────────────────────
// Berechnet wird im Store über die Domänenregel calculateStreak; hier nur Anzeige
function currentStreakOf(id: string): number { return habitStore.streaks[id]?.current ?? 0 }

// ─── Sonstiges ────────────────────────────────────────────────────────────
// Oben angezeigt wird die längste aktuelle Streak aller Habits
const homeStats = computed<HomeStats>(() => ({
  streakDays: Math.max(0, ...Object.values(habitStore.streaks).map(s => s.current)),
  habitsCount: habitStore.habits.filter(isActive).length,
  vicesCount: 0
}))
const user = ref<User>({ id: 1, name: 'Laura M.' })

const currentGreeting = computed<string>(() => {
  const h = now.value.getHours()
  if (h >= 5 && h < 12) return labels.home.morningGreeting
  if (h >= 12 && h < 18) return labels.home.afternoonGreeting
  if (h >= 18 && h < 22) return labels.home.eveningGreeting
  return labels.home.nightGreeting
})

const currentDate = computed<string>(() => now.value.toLocaleDateString('de-DE'))

const currentDayProgress = computed<number>(() => {
  const h = now.value.getHours()
  const m = now.value.getMinutes()
  const s = now.value.getSeconds()
  return ((h * 60 + m + s / 60) / 1440) * 100
})

const todayIndex = computed<number>(() => now.value.getDay())

const weekDays: WeekDay[] = [
  { id: 1, label: labels.weekdays.mon, dayIndex: 1 },
  { id: 2, label: labels.weekdays.tue, dayIndex: 2 },
  { id: 3, label: labels.weekdays.wed, dayIndex: 3 },
  { id: 4, label: labels.weekdays.thu, dayIndex: 4 },
  { id: 5, label: labels.weekdays.fri, dayIndex: 5 },
  { id: 6, label: labels.weekdays.sat, dayIndex: 6 },
  { id: 7, label: labels.weekdays.sun, dayIndex: 0 },
]

let clockTimer: number | undefined

onMounted(async () => {

  // Only load from backend if no habits are cached yet — preserves completedHabitIds
  // across navigation (e.g. after creating a new habit and returning to HomeView)
  if (habitStore.habits.length === 0) {
    await habitStore.loadAllHabits()
  }
  await habitStore.loadDay(toIsoDate(now.value))
  clockTimer = window.setInterval(() => {
    now.value = new Date()
    void habitStore.loadDay(toIsoDate(now.value))
  }, 60_000)
})

function handleEdit(habit: import('@/domain/models/Habit').Habit) {
  habitStore.setHabitToEdit(habit)
  emit('changeView', 'habitEdit')
}

function handleOpenEditSelection() {
  habitStore.clearHabitToEdit()
  emit('changeView', 'habitEdit')
}

// Löschen nimmt auch alle Haken mit, deshalb erst nach Bestätigung (#154)
const deleteCandidate = ref<{ id: string; title: string } | null>(null)

function confirmDelete() {
  const habit = deleteCandidate.value
  deleteCandidate.value = null
  if (habit !== null) habitStore.deleteHabit(habit.id)
}

// Beim Verlassen der View: Timer aufräumen
onUnmounted(() => {
  if (clockTimer !== undefined) clearInterval(clockTimer)
  if (streakToastTimer !== undefined) clearTimeout(streakToastTimer)
})
</script>

<template>
  <main class="app-screen">
    <header class="home-header">
      <div class="home-profile">
        <div class="home-avatar"></div>
        <div>
          <h1 class="home-greeting">{{ currentGreeting }}</h1>
          <p class="home-user-name">{{ user.name }}</p>
        </div>
      </div>
      <button class="home-settings-button" type="button" @click="$emit('changeView', 'settings')">⚙</button>
    </header>

    <section class="home-stats">
      <div><span>🔥</span><b>{{ homeStats.streakDays }} {{ labels.home.streak }}</b></div>
      <div><span>🎯</span><b>{{ homeStats.habitsCount }} {{ labels.home.habits }}</b></div>
      <div><span>🚬</span><b>{{ homeStats.vicesCount }} {{ labels.home.vices }}</b></div>
    </section>

    <section class="app-card">
      <div class="plan-header">
        <p class="date">{{ currentDate }}</p>

        <DailyProgress :completed="completedToday" :total="todayHabits.length" :title="`${dailyProgressPercent}%`" />
      </div>

      <h2 class="app-section-title">{{ labels.home.todayPlan }}</h2>

      <div class="timeline-box">
        <div class="timeline-labels">
          <span v-for="lbl in timelineLabels" :key="lbl.text" class="timeline-label"
            :style="{ left: lbl.percent + '%' }">{{ lbl.text }}</span>
        </div>
        <div class="timeline-main">
          <div class="timeline-progress" :style="{ width: currentDayProgress + '%' }"></div>
        </div>
        <div class="timeline-events">
          <div v-for="block in timelineBlocks" :key="block.id" class="timeline-habit-block"
            :style="{ left: block.left + '%', width: block.width + '%', backgroundColor: block.color }"
            :title="block.label"></div>
        </div>
      </div>

      <p v-if="habitStore.isLoading" class="habit-status">Loading habits...</p>
      <p v-else-if="habitStore.error" class="habit-error">{{ habitStore.error }}</p>

      <TransitionGroup v-else tag="ul" name="habit-fade" class="habit-list">
        <li v-for="habit in todayHabits" :key="habit.id" class="habit-list-item"
          :class="{ done: isHabitDone(habit.id) }">
          <span class="habit-color-dot" :style="{ backgroundColor: habit.color ?? '#7437d8' }"></span>
          <span class="habit-time">
            {{ (habit.scheduledTime && habit.duration != null)
              ? formatTimeRange(habit.scheduledTime, habit.duration)
              : (habit.scheduledTime ? normalizeTime(habit.scheduledTime) : '–') }}
          </span>
          <span class="habit-name">
            {{ habit.title }}
            <span v-if="currentStreakOf(habit.id) > 0" class="habit-streak"
              :title="`${currentStreakOf(habit.id)} ${labels.home.streak}`">🔥 {{ currentStreakOf(habit.id) }}</span>
          </span>
          <button class="habit-action-btn" type="button" @click="handleEdit(habit)" title="Bearbeiten">✎</button>
          <button class="habit-action-btn" type="button" @click="deleteCandidate = habit"
            title="Löschen">×</button>
          <input type="checkbox" class="habit-checkbox" :checked="isHabitDone(habit.id)" :aria-label="habit.title"
            @change="onCheckboxChange(habit.id, $event)" />
        </li>
      </TransitionGroup>

      <p v-if="!habitStore.isLoading && !habitStore.error && allDoneToday" class="all-done">
        {{ labels.home.allDoneToday }}
      </p>
    </section>

    <div v-if="undoCandidateId !== null" class="confirm-overlay" @click.self="cancelUndo">
      <div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="undo-title">
        <p id="undo-title" class="confirm-title">{{ labels.home.undoQuestion }}</p>
        <div class="confirm-actions">
          <button type="button" class="confirm-cancel" @click="cancelUndo">{{ labels.home.undoCancel }}</button>
          <button type="button" class="confirm-accept" @click="confirmUndo">{{ labels.home.undoConfirm }}</button>
        </div>
      </div>
    </div>

    <div v-if="deleteCandidate !== null" class="confirm-overlay" @click.self="deleteCandidate = null">
      <div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
        <p id="delete-title" class="confirm-title">{{ labels.home.deleteQuestion }}</p>
        <p class="confirm-text">{{ deleteCandidate.title }}: {{ labels.home.deleteWarning }}</p>
        <div class="confirm-actions">
          <button type="button" class="confirm-cancel" @click="deleteCandidate = null">
            {{ labels.habitDelete.confirmNo }}
          </button>
          <button type="button" class="confirm-delete" @click="confirmDelete">
            {{ labels.habitDelete.confirmYes }}
          </button>
        </div>
      </div>
    </div>

    <Transition name="toast">
      <div v-if="streakToast !== null" class="streak-toast" role="status">
        {{ labels.home.streakToast }} · {{ streakToast }} {{ labels.home.streak }}
      </div>
    </Transition>

    <section class="app-card">
      <h2 class="app-section-title">{{ labels.home.calendar }}</h2>
      <div class="week">
        <button v-for="day in weekDays" :key="day.id" class="week-day"
          :class="{ active: day.dayIndex === selectedDayIndex, today: day.dayIndex === todayIndex }" type="button"
          :aria-label="day.label" @click="selectDay(day.dayIndex)">
          {{ day.label }}
        </button>
      </div>
    </section>

    <section class="app-card">
      <h2 class="app-section-title">{{ labels.home.habitManagement }}</h2>
      <button class="app-action-button" type="button" @click="$emit('changeView', 'habitCreate')">⊞ {{
        labels.home.createHabit }}</button>
      <button class="app-action-button" type="button" @click="handleOpenEditSelection">✎ {{ labels.home.editHabit
      }}</button>
      <button class="app-action-button" type="button" @click="$emit('changeView', 'habitDelete')">🗑 {{
        labels.home.deleteHabit }}</button>
    </section>

    <BottomNav :current-view="currentView" @changeView="$emit('changeView', $event)" />
  </main>
</template>

<style scoped>
.home-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25px;
}

.home-profile {
  display: flex;
  align-items: center;
  gap: 14px;
}

.home-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: linear-gradient(135deg, #9aa7ff, #222);
}

.home-greeting {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.home-user-name {
  margin: 0;
  color: #1f1f1f;
  font-size: 16px;
}

.home-settings-button {
  width: 48px;
  height: 48px;
  border: none;
  border-radius: 50%;
  background: #f1f1f1;
  font-size: 22px;
  cursor: pointer;
}

.home-stats {
  display: flex;
  justify-content: space-around;
  background: #e7e7e7;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 20px;
}

.home-stats div {
  text-align: center;
}

.home-stats b {
  display: block;
  margin-top: 6px;
  color: #555;
}

.plan-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.date {
  margin: 0;
  color: #777;
  font-size: 12px;
  font-weight: bold;
}

.timeline-box {
  background: white;
  border-radius: 14px;
  padding: 12px 14px 16px;
  margin-bottom: 18px;
}

.timeline-labels {
  position: relative;
  height: 18px;
  margin-bottom: 4px;
}

.timeline-label {
  position: absolute;
  transform: translateX(-50%);
  font-size: 11px;
  font-weight: 700;
  color: #666;
  white-space: nowrap;
}

.timeline-label:first-child {
  transform: translateX(0);
}

.timeline-label:last-child {
  transform: translateX(-100%);
}

.timeline-main {
  height: 5px;
  background: #e7ddff;
  position: relative;
  margin-bottom: 8px;
  border-radius: 3px;
}

.timeline-progress {
  position: absolute;
  left: 0;
  top: 0;
  height: 5px;
  background: #7437d8;
  border-radius: 3px;
}

.timeline-events {
  position: relative;
  height: 10px;
  background: #ebebeb;
  border-radius: 5px;
  overflow: hidden;
}

.timeline-habit-block {
  position: absolute;
  top: 0;
  height: 100%;
  border-radius: 3px;
  opacity: 0.85;
  min-width: 4px;
}

.habit-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.habit-list-item {
  display: grid;
  grid-template-columns: 10px auto minmax(0, 1fr) auto auto auto;
  gap: 8px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;
}

.habit-list-item:last-child {
  border-bottom: none;
}

.habit-color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.habit-time {
  font-weight: 700;
  font-size: 13px;
  white-space: nowrap;
  color: #5a3ec8;
  letter-spacing: 0.02em;
}

.habit-name {
  color: #1f1f1f;
  font-size: 14px;
  text-align: left;
  overflow-wrap: anywhere;
}

/* inline-block: das Durchstreichen erledigter Habits greift nicht auf die Streak über */
.habit-streak {
  display: inline-block;
  margin-left: 6px;
  color: #e8590c;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.habit-action-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  color: #888;
  padding: 2px 4px;
  border-radius: 4px;
}

.habit-action-btn:hover {
  background: #f1f1f1;
  color: #333;
}

.habit-checkbox {
  width: 20px;
  height: 20px;
  accent-color: #7437d8;
  cursor: pointer;
}

.habit-list-item .habit-time,
.habit-list-item .habit-name {
  transition: color 0.3s ease;
}

.habit-list-item.done .habit-time,
.habit-list-item.done .habit-name {
  color: #aaaaaa;
  text-decoration: line-through;
}

.habit-fade-leave-active {
  transition: opacity 0.4s ease, transform 0.4s ease;
}

.habit-fade-leave-to {
  opacity: 0;
  transform: translateX(24px);
}

.habit-fade-move {
  transition: transform 0.4s ease;
}

.habit-status,
.habit-error {
  margin: 0;
  font-size: 13px;
}

.habit-error {
  color: #b00020;
}

.all-done {
  margin: 12px 0 0;
  padding: 12px;
  border-radius: 10px;
  background: #ede8ff;
  color: #5a3ec8;
  font-weight: 700;
  text-align: center;
}

.confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: grid;
  place-items: center;
  z-index: 20;
}

.confirm-dialog {
  background: white;
  border-radius: 14px;
  padding: 20px;
  width: min(280px, 85vw);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}

.confirm-title {
  margin: 0 0 16px;
  font-weight: 700;
  text-align: center;
}

.confirm-actions {
  display: flex;
  gap: 10px;
}

.confirm-actions button {
  flex: 1;
  border: none;
  border-radius: 10px;
  padding: 10px;
  font-weight: 600;
  cursor: pointer;
}

.confirm-cancel {
  background: #f1f1f1;
  color: #333;
}

.confirm-accept {
  background: #7437d8;
  color: white;
}

.confirm-actions .confirm-delete {
  background: #d9534f;
  color: white;
}

.confirm-text {
  margin: -8px 0 16px;
  font-size: 13px;
  text-align: center;
}

.streak-toast {
  position: fixed;
  left: 50%;
  bottom: 90px;
  transform: translateX(-50%);
  background: #1f1f1f;
  color: white;
  padding: 10px 18px;
  border-radius: 20px;
  font-weight: 600;
  white-space: nowrap;
  z-index: 15;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}

.week {
  display: flex;
  justify-content: space-between;
}

.week-day {
  width: 38px;
  height: 38px;
  border: none;
  border-radius: 50%;
  background: white;
  display: grid;
  place-items: center;
  font-size: 13px;
  color: #1f1f1f;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.week-day:hover {
  background: #ede8ff;
  color: #7437d8;
}

.week-day.active {
  background: #7b4dff;
  color: white;
}

.week-day.today:not(.active) {
  outline: 2px solid #7437d8;
  outline-offset: -2px;
}
</style>
