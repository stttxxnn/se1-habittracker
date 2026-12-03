<script setup lang="ts">
import { onMounted } from 'vue';
import { habit_edit_route, router } from '../router';
import { useHabitStore } from '../stores/habitStore';
import labels from '@/presentation/locales/en.json'

const habitStore = useHabitStore()

onMounted(async () => {
  await habitStore.loadAllHabits()
})

</script>

<template>
  <main class="app-screen">
    <header class="app-page-header">
      <button
        class="app-back-button"
        type="button"
        @click="$router.push({name:'home'})"
      >
        &larr;
      </button>

      <h1 class="app-page-title">
        {{labels.habitEdit.selectTitle }}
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
              @click="habit_edit_route(habit.id)"
            >
              {{ habit.title }}
            </button>
          </li>
        </ul>
    </section>
    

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

.edit-error,
.field-error {
  color: #b00020;
}

.app-create-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.app-select,
.color-option,
.weekday-option,
.weekday-option input,
.app-input[type='time'] {
  cursor: pointer;
}

.input-error {
  border-color: #b00020;
}

.field-error {
  font-size: 12px;
}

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