// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createApp } from 'vue'
import { createHabitUseCases, HABIT_USE_CASES } from '@/compositionRoot'
import type { Habit } from '@/domain/models/Habit'
import type { HabitData, HabitRepositoryPort } from '@/domain/Ports/Out/HabitRepositoryPort'
import { useHabitStore } from '@/presentation/stores/habitStore'
import HabitCreateView from '@/presentation/views/HabitCreateView.vue'
import HabitEditView from '@/presentation/views/HabitEditView.vue'
import labels from '@/presentation/locales/en.json'

const texts = labels.habitCreate.validation

const run: Habit = {
  id: 'h1', title: 'Run', createdAt: new Date('2026-12-01'), status: 'paused',
  periodicity: 'weekly', weekdays: ['monday'], scheduledTime: '07:00', duration: 30,
  color: '#4363d8', icon: 'sport', reason: 'Stay fit',
}

// jsdom kennt showModal und close nicht
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn()
  HTMLDialogElement.prototype.close = vi.fn()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

function setup(habits: Habit[] = []) {
  const repo = {
    findAll: vi.fn(async () => habits),
    save: vi.fn(async (data: HabitData) => ({ ...run, ...data, id: 'new' })),
    update: vi.fn(async (id: string, data: HabitData) => ({ ...run, ...data, id })),
  }
  const useCases = createHabitUseCases(repo as unknown as HabitRepositoryPort)
  const pinia = createPinia()
  // Store muss die Use Cases auch ohne gemountete Komponente finden
  createApp({}).provide(HABIT_USE_CASES, useCases).use(pinia)
  setActivePinia(pinia)
  const global = { plugins: [pinia], provide: { [HABIT_USE_CASES as symbol]: useCases } }
  return { repo, pinia, global }
}

type Wrapper = ReturnType<typeof mount>

const name = (w: Wrapper) => w.find(`input[placeholder="${labels.habitCreate.namePlaceholder}"]`)
const duration = (w: Wrapper) => w.find('input[type="number"]')
const periodicity = (w: Wrapper) =>
  w.findAll('select').find(s => s.find('option[value="weekly"]').exists())!

async function submit(w: Wrapper) {
  await w.find('form').trigger('submit')
  await flushPromises()
}

describe('HabitCreateView', () => {
  it('speichert nicht ohne Name und Häufigkeit', async () => {
    const { repo, global } = setup()
    const w = mount(HabitCreateView, { global })
    await submit(w)
    expect(w.text()).toContain(texts.nameRequired)
    expect(w.text()).toContain(texts.periodicityRequired)
    expect(repo.save).not.toHaveBeenCalled()
  })

  it('verlangt bei wöchentlich einen Wochentag und eine positive Dauer', async () => {
    const { repo, global } = setup()
    const w = mount(HabitCreateView, { global })
    await name(w).setValue('Run')
    await periodicity(w).setValue('weekly')
    await duration(w).setValue('0')
    await submit(w)
    expect(w.text()).toContain(texts.weekdayRequired)
    expect(w.text()).toContain(texts.durationInvalid)
    expect(repo.save).not.toHaveBeenCalled()
  })

  it('speichert alle Eingaben und geht zurück zur Startseite', async () => {
    const { repo, global } = setup()
    const w = mount(HabitCreateView, { global })
    await name(w).setValue('  Run  ')
    await periodicity(w).setValue('weekly')
    await w.find('input[type="checkbox"][value="friday"]').setValue(true)
    await w.find('input[type="time"]').setValue('07:30')
    await duration(w).setValue('20')
    // Emoji im Attribut-Selektor findet jsdom nicht
    await w.findAll('.icon-option').find(b => b.text() === labels.habitCreate.icons.sport)!.trigger('click')
    await w.find('input[type="radio"][value="#4363d8"]').setValue()
    await w.find('textarea').setValue(' Stay fit ')
    await submit(w)
    expect(repo.save).toHaveBeenCalledWith({
      title: 'Run', periodicity: 'weekly', weekdays: ['friday'], scheduledTime: '07:30',
      duration: 20, color: '#4363d8', icon: 'sport', reason: 'Stay fit',
    })
    expect(w.emitted('changeView')).toEqual([['home']])
  })

  it('füllt das Formular aus einer Vorlage', async () => {
    const { repo, global } = setup()
    const w = mount(HabitCreateView, { global })
    await submit(w)
    await w.findAll('.template-list-item').find(b => b.text() === 'Read in the morning')!.trigger('click')
    expect(w.text()).not.toContain(texts.nameRequired)
    await submit(w)
    expect(repo.save).toHaveBeenCalledWith({
      title: 'Read in the morning', periodicity: 'daily', weekdays: undefined, scheduledTime: '07:00',
      duration: 20, color: '#4363d8', icon: 'reading', reason: 'Start the day calmly',
    })
  })
})

describe('HabitEditView', () => {
  const unchanged = {
    title: 'Run', status: 'paused', periodicity: 'weekly', weekdays: ['monday'], scheduledTime: '07:00',
    duration: 30, color: '#4363d8', icon: 'sport', reason: 'Stay fit',
  }

  it('übernimmt die Werte der gewählten Gewohnheit', async () => {
    const { repo, pinia, global } = setup([run])
    useHabitStore(pinia).setHabitToEdit(run)
    const w = mount(HabitEditView, { global })
    await flushPromises()
    await submit(w)
    expect(repo.update).toHaveBeenCalledWith('h1', unchanged)
    expect(w.emitted('changeView')).toEqual([['home']])
  })

  it('öffnet das Formular aus der Auswahlliste und speichert Änderungen', async () => {
    const { repo, global } = setup([run])
    const w = mount(HabitEditView, { global })
    await flushPromises()
    await w.find('.edit-list-button').trigger('click')
    await name(w).setValue('Swim')
    await w.findAll('select').find(s => s.find('option[value="paused"]').exists())!.setValue('active')
    await submit(w)
    expect(repo.update).toHaveBeenCalledWith('h1', { ...unchanged, title: 'Swim', status: 'active' })
  })

  it('speichert nicht ohne Name', async () => {
    const { repo, global } = setup([run])
    const w = mount(HabitEditView, { global })
    await flushPromises()
    await w.find('.edit-list-button').trigger('click')
    await name(w).setValue('   ')
    await submit(w)
    expect(w.text()).toContain(texts.nameRequired)
    expect(repo.update).not.toHaveBeenCalled()
  })
})
