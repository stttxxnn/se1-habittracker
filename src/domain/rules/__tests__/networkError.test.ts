import { describe, it, expect } from 'vitest'
import { isNetworkError } from '@/domain/rules/networkError'

describe('isNetworkError', () => {
  it.each([
    'Failed to fetch',
    'NetworkError when attempting to fetch resource.',
    'Network request failed',
    'Load failed',
  ])('erkennt "%s" als Verbindungsfehler', message => {
    expect(isNetworkError(new Error(message))).toBe(true)
  })

  it('erkennt Fehler, die der Server meldet, nicht als Verbindungsfehler', () => {
    expect(isNetworkError(new Error('Invalid API key'))).toBe(false)
    expect(isNetworkError(new Error('JWT expired'))).toBe(false)
  })

  it('verarbeitet auch Werte, die keine Error-Objekte sind', () => {
    expect(isNetworkError('Failed to fetch')).toBe(true)
    expect(isNetworkError(undefined)).toBe(false)
  })
})
