import type { InjectionKey, Ref } from 'vue'

// Was die Oberfläche über die Offline-Warteschlange wissen muss.
// Bereitgestellt in main.ts; die Oberfläche kennt den Adapter dahinter nicht.
export interface OfflineSyncStatus {
  // Anzahl der Haken, die noch nicht beim Server angekommen sind
  pendingCount: Readonly<Ref<number>>
}

export const OFFLINE_SYNC_STATUS: InjectionKey<OfflineSyncStatus> = Symbol('OfflineSyncStatus')
