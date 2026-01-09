<template>
  <div class="space-y-8">
    <div>
      <h1 class="text-3xl font-bold">上传音频转写</h1>
      <p class="text-gray-500 mt-2">支持 MP3, WAV, M4A, AAC, FLAC 等常见音频格式</p>
    </div>

    <UAlert v-if="!isConfigured" color="warning" title="请先配置凭证" icon="i-heroicons-exclamation-triangle">
      <template #description>
        您需要配置火山引擎的 AppId 和 Token 才能使用转写功能
      </template>
      <template #actions>
        <UButton to="/settings" color="warning" variant="soft" size="sm">前往设置</UButton>
      </template>
    </UAlert>

    <div
      class="upload-zone cursor-pointer"
      :class="{ dragging: isDragging, 'opacity-50 pointer-events-none': !isConfigured }"
      @dragover.prevent="isDragging = true"
      @dragleave="isDragging = false"
      @drop.prevent="handleDrop"
      @click="triggerUpload"
    >
      <input ref="fileInputRef" type="file" accept="audio/*" class="hidden" @change="handleFileSelect" />
      <div v-if="isUploading" class="space-y-4">
        <UIcon name="i-heroicons-arrow-up-tray" class="w-12 h-12 mx-auto text-primary animate-pulse" />
        <p class="text-lg">正在上传...</p>
      </div>
      <div v-else class="space-y-4">
        <UIcon name="i-heroicons-cloud-arrow-up" class="w-16 h-16 mx-auto text-gray-400" />
        <p class="text-lg">拖拽音频文件到此处，或点击选择文件</p>
        <p class="text-sm text-gray-500">单个文件最大 500MB</p>
      </div>
    </div>

    <div v-if="recentTasks.length > 0" class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-xl font-semibold">最近转写</h2>
        <div class="flex items-center gap-2">
          <UBadge v-if="isPolling" color="info" variant="subtle">
            <UIcon name="i-heroicons-arrow-path" class="w-3 h-3 animate-spin mr-1" />同步中
          </UBadge>
          <UButton to="/history" variant="link" size="sm" trailing-icon="i-heroicons-arrow-right">查看全部</UButton>
        </div>
      </div>
      <div class="space-y-3">
        <TaskCard v-for="task in recentTasks" :key="task.id" :task="task" @download="downloadAudio" @copy="handleCopy" @delete="removeTask" />
      </div>
    </div>

    <div v-else-if="isConfigured" class="text-center py-12 text-gray-500">
      <UIcon name="i-heroicons-inbox" class="w-16 h-16 mx-auto mb-4" />
      <p>暂无转写记录</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const toast = useToast()
const { tasks, isUploading, isPolling, isConfigured, submit, downloadAudio, copyText, removeTask } = useTranscription()

const fileInputRef = ref<HTMLInputElement>()
const isDragging = ref(false)
const recentTasks = computed(() => tasks.value.slice(0, 5))

const triggerUpload = () => { if (isConfigured.value) fileInputRef.value?.click() }

const handleFileSelect = async (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) { await processFile(file); (e.target as HTMLInputElement).value = "" }
}

const handleDrop = async (e: DragEvent) => {
  isDragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) await processFile(file)
}

const processFile = async (file: File) => {
  if (!file.type.startsWith("audio/")) { toast.add({ title: "请选择音频文件", color: "error" }); return }
  if (file.size > 500 * 1024 * 1024) { toast.add({ title: "文件不能超过 500MB", color: "error" }); return }
  try {
    await submit(file)
    toast.add({ title: "提交成功", description: "正在转写中...", color: "success" })
  } catch (error: any) {
    toast.add({ title: "提交失败", description: error.message, color: "error" })
  }
}

const handleCopy = async (text: string) => {
  try { await copyText(text); toast.add({ title: "已复制", color: "success" }) }
  catch { toast.add({ title: "复制失败", color: "error" }) }
}
</script>
