import { createApp, readonly, ref } from 'vue'
import { createPinia } from 'pinia'
import App from '@/presentation/App.vue'
import '@/presentation/assets/design-system.css'
import { SupabaseHabitAdapter } from '@/infrastructure/Adapter/SupabaseHabitAdapter'
import { OfflineAwareHabitRepository } from '@/infrastructure/Adapter/OfflineAwareHabitRepository'
import { createHabitUseCases, HABIT_USE_CASES } from '@/compositionRoot'
import { OFFLINE_SYNC_STATUS } from '@/presentation/offlineSyncStatus'
import { router } from '@/presentation/router'

const app = createApp(App)
const pinia = createPinia()

// Hier (und nur hier) wird entschieden, welcher Adapter benutzt wird.
// Der Offline-Decorator merkt sich Haken ohne Verbindung und schickt sie später nach (#132).
const repository = new OfflineAwareHabitRepository(
  new SupabaseHabitAdapter(),
  window.localStorage,
  () => navigator.onLine
)
app.provide(HABIT_USE_CASES, createHabitUseCases(repository))

const pendingCount = ref(repository.pendingCount)
repository.onPendingChange(n => { pendingCount.value = n })
app.provide(OFFLINE_SYNC_STATUS, { pendingCount: readonly(pendingCount) })

// Sobald die Verbindung zurück ist (und beim Start), offene Haken nachschicken
window.addEventListener('online', () => { void repository.flush() })
void repository.flush()

app.use(pinia)
app.use(router)
app.mount('#app')
