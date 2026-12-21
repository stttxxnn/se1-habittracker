<script setup lang="ts">
import { ref, watch } from 'vue'
import labels from '@/presentation/locales/en.json'
import type { HabitData } from '@/domain/Ports/Out/HabitRepositoryPort'
import type { HabitStatus } from '@/domain/models/Habit'

type HabitIcon = keyof typeof labels.habitCreate.icons

const props = defineProps<{
  // Werte zum Vorausfüllen; ein neues Objekt füllt das Formular neu
  values?: Partial<HabitData> & { difficulty?: number }
  withStatus?: boolean
  submitLabel: string
  savingLabel: string
  isSaving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  save: [data: HabitData]
}>()

// Vordefinierte Farbpalette für eine einheitliche Darstellung im Dashboard
const colorOptions = [
  { name: labels.habitCreate.colors.red, value: '#e6194b' },
  { name: labels.habitCreate.colors.green, value: '#3cb44b' },
  { name: labels.habitCreate.colors.yellow, value: '#f1c40f' },
  { name: labels.habitCreate.colors.blue, value: '#4363d8' },
  { name: labels.habitCreate.colors.orange, value: '#f58231' },
  { name: labels.habitCreate.colors.purple, value: '#911eb4' },
  { name: labels.habitCreate.colors.cyan, value: '#00a6d6' },
  { name: labels.habitCreate.colors.magenta, value: '#e600a9' },
  { name: labels.habitCreate.colors.lime, value: '#7cb518' },
  { name: labels.habitCreate.colors.teal, value: '#008080' },
  { name: labels.habitCreate.colors.brown, value: '#9a6324' },
  { name: labels.habitCreate.colors.navy, value: '#000075' }
]

// Lokaler Formularzustand für die vom Nutzer eingegebenen Habit-Daten
const title = ref('')
const status = ref<HabitStatus>('active')
const periodicity = ref('')
const weekdays = ref<string[]>([])
const time = ref('')
const duration = ref<number | ''>('')
const difficulty = ref<number | ''>('')
const selectedIcon = ref<HabitIcon | ''>('')
const selectedColor = ref('')
const reason = ref('')

// Referenzen zum Öffnen und Schließen der Dialoge
const iconDialog = ref<HTMLDialogElement | null>(null)
const colorDialog = ref<HTMLDialogElement | null>(null)

// Enthält die Inline-Fehlermeldungen der clientseitigen Formularprüfung
const validationErrors = ref({
  name: '',
  periodicity: '',
  weekdays: '',
  duration: ''
})

function clearValidationErrors() {
  validationErrors.value = {
    name: '',
    periodicity: '',
    weekdays: '',
    duration: ''
  }
}

watch(
  () => props.values,
  values => {
    if (!values) return

    title.value = values.title ?? ''
    status.value = values.status ?? 'active'
    selectedIcon.value = (values.icon as HabitIcon) ?? ''
    selectedColor.value = values.color ?? ''
    periodicity.value = values.periodicity ?? ''
    weekdays.value = values.weekdays ? [...values.weekdays] : []
    time.value = values.scheduledTime ?? ''
    duration.value = values.duration ?? ''
    reason.value = values.reason ?? ''
    difficulty.value = values.difficulty ?? ''

    clearValidationErrors()
  },
  { immediate: true }
)

// Prüft alle relevanten Eingaben, bevor Daten an den Store weitergegeben werden
function validateForm(): boolean {
  clearValidationErrors()

  if (!title.value.trim()) {
    validationErrors.value.name =
      labels.habitCreate.validation.nameRequired
  }

  if (!periodicity.value) {
    validationErrors.value.periodicity =
      labels.habitCreate.validation.periodicityRequired
  }

  // Bei einer wöchentlichen Gewohnheit muss mindestens ein Wochentag gewählt sein
  if (
    periodicity.value === 'weekly' &&
    weekdays.value.length === 0
  ) {
    validationErrors.value.weekdays =
      labels.habitCreate.validation.weekdayRequired
  }

  // Eine optionale Dauer muss eine positive Zahl sein
  if (
    duration.value !== '' &&
    (!Number.isFinite(duration.value) || duration.value <= 0)
  ) {
    validationErrors.value.duration =
      labels.habitCreate.validation.durationInvalid
  }

  return Object.values(validationErrors.value)
    .every(error => error === '')
}

function handleSubmit() {
  if (!validateForm()) return

  emit('save', {
    title: title.value.trim(),
    ...(props.withStatus && { status: status.value }),
    periodicity: periodicity.value || undefined,
    weekdays: periodicity.value === 'weekly' && weekdays.value.length
      ? weekdays.value
      : undefined,
    scheduledTime: time.value || undefined,
    duration: typeof duration.value === 'number' ? duration.value : undefined,
    color: selectedColor.value || undefined,
    icon: selectedIcon.value || undefined,
    reason: reason.value.trim() || undefined
  })
}
</script>

<template>
  <!-- Formular zum Anlegen und Bearbeiten eines Habits -->
  <section class="app-card">
    <form class="app-form" novalidate @submit.prevent="handleSubmit">

      <label class="app-label">
        {{ labels.habitCreate.habitLabel }}

        <input
          v-model="title"
          class="app-input"
          :class="{ 'input-error': validationErrors.name }"
          :aria-invalid="Boolean(validationErrors.name)"
          :placeholder="labels.habitCreate.namePlaceholder"
        />

        <span v-if="validationErrors.name" class="field-error">
          {{ validationErrors.name }}
        </span>
      </label>


      <div class="app-form-row">
        <label class="app-label">
          {{ labels.habitCreate.iconLabel }}

          <button
            class="icon-picker-button"
            type="button"
            @click="iconDialog?.showModal()"
          >
            <span v-if="selectedIcon" class="selected-icon">
              {{ labels.habitCreate.icons[selectedIcon] }}
            </span>

            <span v-else>
              {{ labels.habitCreate.iconPlaceholder }}
            </span>
          </button>
        </label>
        
        <label class="app-label">
          {{ labels.habitCreate.colorLabel }}

          <button
            class="color-picker-button"
            type="button"
            @click="colorDialog?.showModal()"
          >
            <span
              v-if="selectedColor"
              class="selected-color-swatch"
              :style="{ backgroundColor: selectedColor }"
            ></span>

            <span v-else>
              {{ labels.habitCreate.chooseColor }}
            </span>
          </button>
        </label>
      </div>

      <label v-if="withStatus" class="app-label">
        {{ labels.habitEdit.statusLabel }}

        <select v-model="status" class="app-select">
          <option value="active">
            {{ labels.habitEdit.statusActive }}
          </option>

          <option value="paused">
            {{ labels.habitEdit.statusPaused }}
          </option>
        </select>
      </label>

      <label class="app-label">
        {{ labels.habitCreate.periodicityLabel }}

        <select
          v-model="periodicity"
          class="app-select"
          :class="{ 'input-error': validationErrors.periodicity }"
          :aria-invalid="Boolean(validationErrors.periodicity)"
        >
          <option value="" disabled>
            {{ labels.habitCreate.periodicityPlaceholder }}
          </option>

          <option
            v-for="(label, value) in labels.habitCreate.periodicities"
            :key="value"
            :value="value"
          >
            {{ label }}
          </option>
        </select>
        <span v-if="validationErrors.periodicity" class="field-error">
          {{ validationErrors.periodicity }}
        </span>
      </label>
      
      <!-- Wochentage werden nur bei wöchentlicher Periodizität angezeigt -->
      <fieldset
        v-if="periodicity === 'weekly'"
        class="weekday-fieldset"
      >
        <legend>{{ labels.habitCreate.weekdaysLabel }}</legend>

        <label
          v-for="(label, day) in labels.habitCreate.weekdays"
          :key="day"
          class="weekday-option"
        >
          <input v-model="weekdays" type="checkbox" :value="day" />
          {{ label }}
        </label>

        <span v-if="validationErrors.weekdays" class="field-error">
          {{ validationErrors.weekdays }}
        </span>
      </fieldset>

      <label class="app-label">
        {{ labels.habitCreate.timeLabel }}
        <input
          v-model="time"
          class="app-input"
          type="time"
        />
      </label>

      <label class="app-label">
        {{ labels.habitCreate.durationLabel }}
        <input
          v-model.number="duration"
          class="app-input"
          :placeholder="labels.habitCreate.durationPlaceholder"
          :class="{ 'input-error': validationErrors.duration }"
          type="number"
          min="1"
        />
        <span v-if="validationErrors.duration" class="field-error">
          {{ validationErrors.duration }}
        </span>
      </label>

      <label class="app-label">
        {{ labels.habitCreate.reasonLabel }}
        <textarea
          v-model="reason"
          class="app-textarea"
          :placeholder="labels.habitCreate.reasonPlaceholder"
        ></textarea>
      </label>

      <label class="app-label">
        {{ labels.habitCreate.difficultyLabel }}
        
        <select v-model.number="difficulty" class="app-select">
          <option value="">
            {{ labels.habitCreate.difficultyPlaceholder }}
          </option>
          <option
            v-for="(label, key, index) in labels.habitCreate.difficulties"
            :key="key"
            :value="index + 1"
          >
            {{ label }}
          </option>
        </select>
      </label>

      <button
        class="app-create-button"
        type="submit"
        :disabled="isSaving"
      >
        {{ isSaving ? savingLabel : submitLabel }}
      </button>

      <p v-if="error" class="field-error">
        {{ error }}
      </p>
    </form>
  </section>

  <!-- Dialog mit den verfügbaren Habit-Icons -->
  <dialog ref="iconDialog" class="icon-dialog">
    <header class="icon-dialog-header">
      <h2>{{ labels.habitCreate.iconPlaceholder }}</h2>

      <button
        class="icon-dialog-close"
        type="button"
        @click="iconDialog?.close()"
      >
        &times;
      </button>
    </header>

    <div class="icon-options">
      <button
        v-for="(symbol, value) in labels.habitCreate.icons"
        :key="value"
        class="icon-option"
        :class="{ selected: selectedIcon === value }"
        type="button"
        :title="symbol"
        :aria-label="symbol"
        @click="
          selectedIcon = value;
          iconDialog?.close()
        "
      >
        <span aria-hidden="true">{{ symbol }}</span>
      </button>
    </div>
  </dialog>

  <!-- Dialog mit der begrenzten Farbauswahl -->
  <dialog ref="colorDialog" class="color-dialog">
    <header class="color-dialog-header">
      <h2>{{ labels.habitCreate.chooseColor }}</h2>

      <button
        class="color-dialog-close"
        type="button"
        @click="colorDialog?.close()"
      >
        &times;
      </button>
    </header>

    <div class="color-options">
      <label
        v-for="color in colorOptions"
        :key="color.value"
        class="color-option"
        :title="color.name"
      >
        <input
          v-model="selectedColor"
          class="color-radio"
          type="radio"
          name="habit-color"
          :value="color.value"
          :aria-label="color.name"
          @change="colorDialog?.close()"
        />

        <span
          class="color-swatch"
          :style="{ backgroundColor: color.value }"
          aria-hidden="true"
        ></span>
      </label>
    </div>
  </dialog>
</template>

<style scoped>
/* Interaktive Formularelemente */
.app-select,
.color-option,
.weekday-option,
.weekday-option input,
.app-input[type='time'] {
  cursor: pointer;
}

.app-create-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Validierungszustände */

.input-error {
  border-color: #b00020;
}

.field-error {
  color: #b00020;
  font-size: 12px;
}

/* Gemeinsame Auswahlfelder für Icon und Farbe */

.icon-picker-button,
.color-picker-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 46px;
  padding: 6px 12px;
  border: 1px solid #cccccc;
  border-radius: 20px;
  background: #ffffff;
  color: #1f1f1f;
  text-align: center;
}

.selected-icon {
  display: inline-grid;
  flex: 0 0 24px;
  place-items: center;
  width: 24px;
  height: 24px;
  font-size: 20px;
  line-height: 1;
}

.selected-color-swatch {
  width: 24px;
  height: 24px;
  border: 1px solid rgb(0 0 0 / 15%);
  border-radius: 50%;
}

/* Auswahl der Wochentage */

.weekday-fieldset {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
  color: #555555;
  font-size: 12px;
}

.weekday-fieldset legend {
  grid-column: 1 / -1;
  margin-bottom: 6px;
}

.weekday-option {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Gemeinsame Grundgestaltung aller Dialoge */
.color-dialog,
.icon-dialog {
  width: min(342px, calc(100% - 32px));
  padding: 16px;
  border: 0;
  border-radius: 14px;
}

.color-dialog::backdrop,
.icon-dialog::backdrop {
  background: rgb(0 0 0 / 40%);
}

/* Gemeinsame Dialog-Kopfzeilen */
.icon-dialog-header,
.color-dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.icon-dialog-header h2,
.color-dialog-header h2 {
  margin: 0;
  font-size: 18px;
}

.icon-dialog-close,
.color-dialog-close {
  border: 0;
  background: transparent;
  font-size: 24px;
}

/* Icon-Auswahl */
.icon-options {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
  margin-top: 16px;
}

.icon-option {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border: 1px solid #dddddd;
  border-radius: 10px;
  background: #ffffff;
  font-size: 24px;
}

.icon-option.selected {
  border-color: #7b4dff;
  outline: 2px solid #7b4dff;
}

/* Farbauswahl */
.color-options {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-top: 16px;
}

.color-option {
  position: relative;
  display: grid;
  place-items: center;
}

.color-radio {
  position: absolute;
  opacity: 0;
}

.color-swatch {
  width: 38px;
  height: 38px;
  border: 1px solid rgb(0 0 0 / 15%);
  border-radius: 50%;
}

.color-radio:checked + .color-swatch {
  outline: 3px solid #1f1f1f;
  outline-offset: 2px;
}
</style>