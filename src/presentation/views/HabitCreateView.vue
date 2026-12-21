<script setup lang="ts">
import { ref } from 'vue'
import labels from '@/presentation/locales/en.json'
import { useHabitStore } from '@/presentation/stores/habitStore'
import HabitForm from '@/presentation/components/HabitForm.vue'
import { HABIT_TEMPLATES, type HabitTemplate } from '@/domain/data/habitTemplates'
import type { HabitData } from '@/domain/Ports/Out/HabitRepositoryPort'

// Event zum Wechseln zurück zur HomeView
const emit = defineEmits<{
  changeView: [view: string]
}>()

const habitStore = useHabitStore()

// Referenz zum Öffnen und Schließen des Vorlagen-Dialogs
const templateDialog = ref<HTMLDialogElement | null>(null)

// Name der ausgewählten Vorlage für die Anzeige im Auswahl-Button
const selectedTemplateTitle = ref('')

// Werte der Vorlage, mit denen das Formular vorausgefüllt wird
const prefill = ref<HabitTemplate>()

function applyTemplate(template: HabitTemplate) {
  selectedTemplateTitle.value = template.title
  // Kopie, damit dieselbe Vorlage das Formular erneut ausfüllt
  prefill.value = { ...template }
  templateDialog.value?.close()
}

async function handleCreate(data: HabitData) {
  await habitStore.createHabit(data)

  if (!habitStore.error) {
    emit('changeView', 'home')
  }
}
</script>

<template>
  <main class="app-screen">
    <!-- Seitenkopf mit Zurück-Button -->
    <header class="app-page-header">
      <button class="app-back-button" type="button" @click="$emit('changeView', 'home')">
        ←
      </button>

      <h1 class="app-page-title">{{ labels.habitCreate.title }}</h1>
    </header>

    <!-- Umschalter zwischen Habit und Vice; aktuell ist Habit aktiv -->
    <div class="app-tabs">
      <button class="app-tab active" type="button">
        {{ labels.habitCreate.habitTab }}
      </button>

      <button class="app-tab" type="button" disabled>
        {{ labels.habitCreate.viceTab }}
      </button>
    </div>

    <!-- Optionale Auswahl einer vordefinierten Habit-Vorlage -->
    <section class="app-card">
      <div class="app-label">
        <span>
          {{ labels.habitCreate.templateLabel }}
        </span>

        <button
          class="template-open-button"
          type="button"
          @click="templateDialog?.showModal()"
        >
          {{ selectedTemplateTitle ||
            labels.habitCreate.chooseTemplate }}
        </button>
      </div>
    </section>

    <HabitForm
      :values="prefill"
      :submit-label="labels.habitCreate.create"
      :saving-label="labels.habitCreate.saving"
      :is-saving="habitStore.isLoading"
      :error="habitStore.error"
      @save="handleCreate"
    />

    <!-- Dialog mit den verfügbaren Habit-Vorlagen -->
    <dialog ref="templateDialog" class="template-dialog">
      <header class="template-dialog-header">
        <h2>{{ labels.habitCreate.templateModalTitle }}</h2>

        <button
          type="button"
          class="template-close-button"
          @click="templateDialog?.close()"
        >
          &times;
        </button>
      </header>

      <div class="template-list">
        <button
          v-for="template in HABIT_TEMPLATES"
          :key="template.title"
          type="button"
          class="template-list-item"
          @click="applyTemplate(template)"
        >
          {{ template.title }}
        </button>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
/* Auswahl der Habit-Vorlage */
.template-dialog {
  width: min(342px, calc(100% - 32px));
  padding: 16px;
  border: 0;
  border-radius: 14px;
}

.template-dialog::backdrop {
  background: rgb(0 0 0 / 40%);
}

.template-dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.template-dialog-header h2 {
  margin: 0;
  font-size: 18px;
}

.template-close-button {
  border: 0;
  background: transparent;
  font-size: 24px;
}

.template-open-button {
  width: 100%;
  padding: 12px;
  border: 1px solid #cccccc;
  border-radius: 20px;
  background: #ffffff;
  text-align: left;
}

.template-list {
  display: grid;
  gap: 8px;
  max-height: 55vh;
  margin-top: 14px;
  overflow-y: auto;
}

.template-list-item {
  padding: 12px;
  border: 1px solid #dddddd;
  border-radius: 10px;
  background: #f5f5f5;
  text-align: left;
}
</style>
