import type { Habit } from '@/domain/models/Habit'

export type HabitTemplate = Omit<Habit, 'id' | 'createdAt' | 'status'> & {
  difficulty: number
}

// Vorlagen, mit denen das Formular beim Anlegen vorausgefüllt werden kann
export const HABIT_TEMPLATES: HabitTemplate[] = [
  {
    title: 'Read in the morning',
    icon: 'reading',
    color: '#4363d8',
    periodicity: 'daily',
    scheduledTime: '07:00',
    duration: 20,
    reason: 'Start the day calmly',
    difficulty: 2
  },
  {
    title: 'Drink enough water',
    icon: 'water',
    color: '#00a6d6',
    periodicity: 'daily',
    scheduledTime: '09:00',
    duration: 5,
    reason: 'Stay hydrated',
    difficulty: 1
  },
  {
    title: 'Exercise',
    icon: 'sport',
    color: '#3cb44b',
    periodicity: 'weekly',
    weekdays: ['monday', 'wednesday', 'friday'],
    scheduledTime: '18:00',
    duration: 60,
    reason: 'Improve my fitness',
    difficulty: 4
  },
  {
    title: 'Meditate',
    icon: 'meditation',
    color: '#911eb4',
    periodicity: 'daily',
    scheduledTime: '07:30',
    duration: 10,
    reason: 'Reduce stress',
    difficulty: 2
  },
  {
    title: 'Write a journal',
    icon: 'journal',
    color: '#f58231',
    periodicity: 'daily',
    scheduledTime: '21:00',
    duration: 15,
    reason: 'Reflect on my day',
    difficulty: 2
  },
  {
    title: 'Learn vocabulary',
    icon: 'language',
    color: '#e600a9',
    periodicity: 'daily',
    scheduledTime: '17:00',
    duration: 20,
    reason: 'Improve my language skills',
    difficulty: 3
  },
  {
    title: 'Take a cold shower',
    icon: 'coldShower',
    color: '#008080',
    periodicity: 'daily',
    scheduledTime: '07:15',
    duration: 5,
    reason: 'Feel more energetic',
    difficulty: 4
  },
  {
    title: 'Go to bed early',
    icon: 'sleep',
    color: '#000075',
    periodicity: 'daily',
    scheduledTime: '22:30',
    duration: 30,
    reason: 'Improve my sleep schedule',
    difficulty: 3
  }
]
