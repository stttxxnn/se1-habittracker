import { describe, it, expect } from 'vitest'
import { isDayComplete } from '@/domain/rules/dailyChecklist'

describe('isDayComplete', () => {
  it('ist bei keinem eingeplanten Habit nicht erledigt (Grenzwert 0)', () => {
    expect(isDayComplete([], new Set())).toBe(false)
  })

  it('ist bei keinem eingeplanten Habit auch dann nicht erledigt, wenn alte Haken existieren', () => {
    expect(isDayComplete([], new Set(['h1']))).toBe(false)
  })

  it('ist erledigt, wenn das einzige Habit abgehakt ist (Grenzwert 1)', () => {
    expect(isDayComplete(['h1'], new Set(['h1']))).toBe(true)
  })

  it('ist nicht erledigt, wenn das einzige Habit offen ist', () => {
    expect(isDayComplete(['h1'], new Set())).toBe(false)
  })

  it('ist nicht erledigt, wenn genau eines von mehreren fehlt', () => {
    expect(isDayComplete(['h1', 'h2', 'h3'], new Set(['h1', 'h3']))).toBe(false)
  })

  it('ist erledigt, wenn alle eingeplanten Habits abgehakt sind', () => {
    expect(isDayComplete(['h1', 'h2', 'h3'], new Set(['h3', 'h1', 'h2']))).toBe(true)
  })

  it('ignoriert Haken von Habits, die heute nicht eingeplant sind', () => {
    expect(isDayComplete(['h1'], new Set(['h1', 'h-nicht-heute']))).toBe(true)
    expect(isDayComplete(['h1', 'h2'], new Set(['h1', 'h-nicht-heute']))).toBe(false)
  })
})
