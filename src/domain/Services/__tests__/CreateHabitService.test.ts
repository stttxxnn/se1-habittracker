import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateHabitService } from '../CreateHabitService'
import type { HabitRepositoryPort } from '../../Ports/Out/HabitRepositoryPort'

describe('PR-05: Titelvalidierung im CreateHabitService', () => {
    const repository = {
        findById: vi.fn(),
        findAll: vi.fn(),
        save: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        completeForDay: vi.fn(),
        uncompleteForDay: vi.fn(),
        getCompletionsForDay: vi.fn(),
        getAllCompletions: vi.fn(),
    } satisfies HabitRepositoryPort

    const service = new CreateHabitService(repository)
    const errorMessage = 'Der Titel eines Habits darf nicht leer sein.'

    beforeEach(() => {
        repository.save.mockReset()
    })

    it('lehnt einen leeren Titel ab', async () => {
        await expect(service.execute({ title: '' })).rejects.toThrow(errorMessage)
        expect(repository.save).not.toHaveBeenCalled()
    })

    it('lehnt einen Titel aus Leerzeichen ab', async () => {
        await expect(service.execute({ title: '   ' })).rejects.toThrow(errorMessage)
        expect(repository.save).not.toHaveBeenCalled()
    })

    it('erstellt eine Gewohnheit mit gültigem Titel', async () => {
        const savedHabit = {
            id: 'test-1',
            title: 'Meditate',
            createdAt: new Date('2026-12-01T12:00:00Z'),
        }
        repository.save.mockResolvedValue(savedHabit)

        const result = await service.execute({ title: 'Meditate' })

        expect(repository.save).toHaveBeenCalledTimes(1)
        expect(repository.save).toHaveBeenCalledWith({ title: 'Meditate' })
        expect(result).toEqual(savedHabit)
    })

    it('entfernt Leerzeichen am Anfang und Ende des Titels vor dem Speichern', async () => {
        await service.execute({ title: '  Meditate  ' })

        expect(repository.save).toHaveBeenCalledTimes(1)
        expect(repository.save).toHaveBeenCalledWith({ title: 'Meditate' })
    })
})