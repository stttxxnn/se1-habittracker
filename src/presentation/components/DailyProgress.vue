<script setup lang="ts">
import labels from '@/presentation/locales/en.json'

defineProps<{
    completed: number
    total: number
}>()
</script>

<template>
    <span v-if="total > 0" class="daily-progress" role="status">
        {{ completed }}/{{ total }} {{ labels.dailyProgress.completed }}
    </span>
</template>

<style scoped>
.daily-progress {
    font-size: 12px;
    font-weight: 600;
    color: #555;
    white-space: nowrap;
}
</style>