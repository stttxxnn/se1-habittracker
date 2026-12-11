<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref } from 'vue'
import labels from '@/presentation/locales/en.json'
import { OFFLINE_SYNC_STATUS } from '@/presentation/offlineSyncStatus'

// Zeigt an, dass die App offline ist bzw. noch Haken nachgeschickt werden (#132)
const status = inject(OFFLINE_SYNC_STATUS, null)
const isOnline = ref(navigator.onLine)
const pending = computed(() => status?.pendingCount.value ?? 0)

function update() { isOnline.value = navigator.onLine }
onMounted(() => {
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
})
onUnmounted(() => {
  window.removeEventListener('online', update)
  window.removeEventListener('offline', update)
})

const message = computed(() => {
  if (!isOnline.value) {
    return pending.value > 0
      ? `${labels.offline.offline} ${pending.value} ${labels.offline.pendingSuffix}`
      : labels.offline.offline
  }
  return pending.value > 0 ? labels.offline.syncing : null
})
</script>

<template>
  <div v-if="message" class="offline-banner" :class="{ syncing: isOnline }" role="status">
    {{ message }}
  </div>
</template>

<style scoped>
.offline-banner {
  position: sticky;
  top: 0;
  z-index: 30;
  padding: 8px 14px;
  background: #fff4e5;
  color: #8a4b00;
  border-bottom: 1px solid #f0c48a;
  font-size: 13px;
  font-weight: 600;
  text-align: center;
}

.offline-banner.syncing {
  background: #ede8ff;
  color: #5a3ec8;
  border-bottom-color: #cbbcff;
}
</style>
