// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createHabitUseCases, HABIT_USE_CASES } from '@/compositionRoot'
import type { Habit } from '@/domain/models/Habit'
import type { HabitRepositoryPort } from '@/domain/Ports/Out/HabitRepositoryPort'
import HomeView from '@/presentation/views/HomeView.vue'
import labels from '@/presentation/locales/en.json'

const run: Habit = { id: 'h1', title: 'Run', createdAt: new Date('2026-12-01'), periodicity: 'daily' }

async function setup() {
  const repo = {
    findAll: vi.fn(async () => [run]),
    getCompletionsForDay: vi.fn(async () => []),
    getAllCompletions: vi.fn(async () => []),
    delete: vi.fn(async () => {}),
  }
  const wrapper = mount(HomeView, {
    props: { currentView: 'home' },
    global: {
      plugins: [createPinia()],
      provide: { [HABIT_USE_CASES as symbol]: createHabitUseCases(repo as unknown as HabitRepositoryPort) },
    },
  })
  await flushPromises()
  await wrapper.find('button[title="Löschen"]').trigger('click')
  return { repo, wrapper }
}

const button = (w: Awaited<ReturnType<typeof setup>>['wrapper'], text: string) =>
  w.find('[role="dialog"]').findAll('button').find(b => b.text() === text)!

describe('Löschen auf der Startseite', () => {
  it('fragt vor dem Löschen nach', async () => {
    const { repo, wrapper } = await setup()
    expect(wrapper.find('[role="dialog"]').text()).toContain('Run')
    expect(repo.delete).not.toHaveBeenCalled()
  })

  it('behält die Gewohnheit bei Abbruch', async () => {
    const { repo, wrapper } = await setup()
    await button(wrapper, labels.habitDelete.confirmNo).trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(repo.delete).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Run')
  })

  it('löscht erst nach Bestätigung', async () => {
    const { repo, wrapper } = await setup()
    await button(wrapper, labels.habitDelete.confirmYes).trigger('click')
    await flushPromises()
    expect(repo.delete).toHaveBeenCalledWith('h1')
    expect(wrapper.find('button[title="Löschen"]').exists()).toBe(false)
  })
})
