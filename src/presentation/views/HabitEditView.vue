<script setup lang="ts">
import { onMounted, ref } from 'vue'
import labels from '@/presentation/locales/en.json'
import { useHabitStore } from '@/presentation/stores/habitStore'
import HabitForm from '@/presentation/components/HabitForm.vue'
import type { Habit } from '@/domain/models/Habit'
import type { HabitData } from '@/domain/Ports/Out/HabitRepositoryPort'

const emit = defineEmits<{
  changeView: [view: string]
}>()

const habitStore = useHabitStore()

const selectedHabit = ref<Habit | null>(habitStore.habitToEdit)
const isEditingForm = ref(Boolean(habitStore.habitToEdit))

onMounted(async () => {
  await habitStore.loadAllHabits()
})

function startEditingHabit(habit: Habit) {
  selectedHabit.value = habit
  habitStore.setHabitToEdit(habit)
  isEditingForm.value = true
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
}

function backToSelection() {
  isEditingForm.value = false
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
}

async function handleUpdate(data: HabitData) {
  if (!selectedHabit.value) return

  await habitStore.updateHabit(selectedHabit.value.id, data)

  if (!habitStore.error) {
    emit('changeView', 'home')
  }
}
</script>

<template>
  <main class="app-screen">
    <header class="app-page-header">
      <button
        class="app-back-button"
        type="button"
        @click="isEditingForm ? backToSelection() : $emit('changeView', 'home')"
      >
        &larr;
      </button>

      <h1 class="app-page-title">
        {{ isEditingForm ? labels.habitEdit.title : labels.habitEdit.selectTitle }}
      </h1>
    </header>

    <div class="app-tabs">
      <button class="app-tab active" type="button">
        {{ labels.habitCreate.habitTab }}
      </button>

      <button class="app-tab" type="button" disabled>
        {{ labels.habitCreate.viceTab }}
      </button>
    </div>

    <template v-if="!isEditingForm">
      <section class="app-card edit-selection-card">
        <h2 class="app-section-title">{{ labels.habitDelete.habitsLabel }}</h2>

        <p v-if="habitStore.isLoading" class="edit-status">
          Loading habits...
        </p>

        <p v-else-if="habitStore.error" class="edit-error">
          {{ habitStore.error }}
        </p>

        <p v-else-if="habitStore.habits.length === 0" class="edit-status">
          {{ labels.habitEdit.empty }}
        </p>

        <ul v-else class="edit-list">
          <li
            v-for="habit in habitStore.habits"
            :key="habit.id"
            class="edit-list-row"
          >
            <button
              class="edit-list-button"
              type="button"
              @click="startEditingHabit(habit)"
            >
              {{ habit.title }}
            </button>
          </li>
        </ul>
      </section>
    </template>

    <HabitForm
      v-else
      :values="selectedHabit ?? undefined"
      with-status
      :submit-label="labels.habitEdit.save"
      :saving-label="labels.habitEdit.saving"
      :is-saving="habitStore.isLoading"
      :error="habitStore.error"
      @save="handleUpdate"
    />
  </main>
</template>

<style scoped>
.edit-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.edit-selection-card {
  padding: 18px 16px 28px;
}

.edit-list-row {
  margin-bottom: 12px;
}

.edit-list-button {
  display: block;
  width: 100%;
  background: #ffffff;
  border: none;
  border-radius: 12px;
  padding: 18px 18px;
  color: #1f1f1f;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}

.edit-status,
.edit-error {
  margin: 0;
  font-size: 13px;
}

.edit-error {
  color: #b00020;
}
</style>
