import { describe, expect, it } from 'vitest'
import { getCompletionDate } from '../getCompletionDate'

describe('PR-02: Lokales Erledigungsdatum in Europe/Berlin', () => {
    const cases = [
        // Winterzeit in Berlin: UTC+1
        ['Winter 23:59', '2026-12-01T23:59:00+01:00', '2026-12-01'],
        ['Winter 00:00', '2026-12-02T00:00:00+01:00', '2026-12-02'],
        ['Winter 00:59', '2026-12-02T00:59:00+01:00', '2026-12-02'],
        ['Winter 01:00', '2026-12-02T01:00:00+01:00', '2026-12-02'],
        ['Winter 01:59', '2026-12-02T01:59:00+01:00', '2026-12-02'],
        ['Winter 02:00', '2026-12-02T02:00:00+01:00', '2026-12-02'],

        // Sommerzeit in Berlin: UTC+2
        ['Sommer 23:59', '2026-07-01T23:59:00+02:00', '2026-07-01'],
        ['Sommer 00:00', '2026-07-02T00:00:00+02:00', '2026-07-02'],
        ['Sommer 00:59', '2026-07-02T00:59:00+02:00', '2026-07-02'],
        ['Sommer 01:00', '2026-07-02T01:00:00+02:00', '2026-07-02'],
        ['Sommer 01:59', '2026-07-02T01:59:00+02:00', '2026-07-02'],
        ['Sommer 02:00', '2026-07-02T02:00:00+02:00', '2026-07-02'],
    ] as const

    it.each(cases)('%s', (_name, timestamp, expectedDate) => {
        const actualDate = getCompletionDate(new Date(timestamp))

        expect(actualDate).toBe(expectedDate)
    })
})