<template>
  <div class="task-card bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800">
    <div class="flex items-start justify-between gap-4">
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <UIcon v-if="task.status === 'completed'" name="i-heroicons-check-circle" class="w-5 h-5 text-green-500 shrink-0" />
          <UIcon v-else-if="task.status === 'failed'" name="i-heroicons-x-circle" class="w-5 h-5 text-red-500 shrink-0" />
          <UIcon v-else name="i-heroicons-arrow-path" class="w-5 h-5 text-blue-500 shrink-0 animate-spin" />
          <span class="font-medium truncate">{{ task.fileName }}</span>
        </div>
        <div class="flex items-center gap-3 mt-1 text-sm text-gray-500">
          <span>{{ formatFileSize(task.fileSize) }}</span>
          <span>{{ formatTime(task.createdAt) }}</span>
          <UBadge :color="statusColor" variant="subtle" size="xs">{{ statusText }}</UBadge>
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <UButton v-if="task.audioBlob" variant="ghost" size="xs" icon="i-heroicons-arrow-down-tray" @click="$emit('download', task.id)" />
        <UButton v-if="task.result?.text" variant="ghost" size="xs" icon="i-heroicons-clipboard-document" @click="$emit('copy', task.result.text)" />
        <UButton variant="ghost" size="xs" color="error" icon="i-heroicons-trash" @click="$emit('delete', task.id)" />
      </div>
    </div>

    <div v-if="task.status === 'processing' || task.status === 'pending'" class="mt-3">
      <UProgress :value="task.progress || 0" size="sm" />
    </div>

    <UAlert v-if="task.status === 'failed' && task.error" color="error" variant="subtle" :title="task.error" size="sm" class="mt-3" />

    <div v-if="task.status === 'completed' && task.result" class="mt-4">
      <div class="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
        <p class="text-sm whitespace-pre-wrap leading-relaxed">{{ displayText }}</p>
        <button v-if="!showDetail && task.result.text.length > 200" class="text-primary text-sm mt-2 hover:underline" @click="expanded = !expanded">
          {{ expanded ? "收起" : "展开全部" }}
        </button>
      </div>

      <div v-if="showDetail && task.result.segments?.length" class="mt-4 space-y-2">
        <h4 class="text-sm font-medium text-gray-500">分段详情</h4>
        <div v-for="(seg, i) in task.result.segments" :key="i" class="flex gap-3 text-sm bg-gray-50 dark:bg-gray-800 rounded p-3">
          <span class="text-gray-400 shrink-0 font-mono">{{ formatDuration(seg.start) }}</span>
          <span v-if="seg.speaker" class="text-primary shrink-0">{{ seg.speaker }}</span>
          <span class="flex-1">{{ seg.text }}</span>
        </div>
      </div>

      <div v-if="task.result.duration" class="mt-2 text-xs text-gray-400">
        时长: {{ formatDuration(task.result.duration * 1000) }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Task } from "~/types"

const props = defineProps<{ task: Task; showDetail?: boolean }>()
defineEmits<{ download: [id: string]; copy: [text: string]; delete: [id: string] }>()

const expanded = ref(false)

const statusColor = computed(() => {
  const map: Record<string, "success" | "error" | "info" | "neutral"> = {
    completed: "success", failed: "error", processing: "info"
  }
  return map[props.task.status] || "neutral"
})

const statusText = computed(() => {
  const map: Record<string, string> = { completed: "已完成", failed: "失败", processing: "处理中", pending: "等待中" }
  return map[props.task.status] || "未知"
})

const displayText = computed(() => {
  const text = props.task.result?.text || ""
  if (props.showDetail || expanded.value || text.length <= 200) return text
  return text.slice(0, 200) + "..."
})

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const formatTime = (ts: number): string => {
  const date = new Date(ts)
  const now = new Date()
  const diff = now.getTime() - ts
  if (diff < 60000) return "刚刚"
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

const formatDuration = (ms: number): string => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`
}
</script>
