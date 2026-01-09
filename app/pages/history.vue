<template>
  <div class="space-y-8">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-3xl font-bold">历史记录</h1>
        <p class="text-gray-500 mt-2">查看所有转写任务</p>
      </div>
      <div class="flex items-center gap-2">
        <UBadge v-if="isPolling" color="info" variant="subtle">
          <UIcon name="i-heroicons-arrow-path" class="w-3 h-3 animate-spin mr-1" />同步中
        </UBadge>
        <UButton variant="soft" size="sm" icon="i-heroicons-arrow-path" :disabled="isPolling" @click="refreshTasks">
          刷新
        </UButton>
      </div>
    </div>

    <div v-if="tasks.length > 0" class="space-y-3">
      <TaskCard
        v-for="task in tasks"
        :key="task.id"
        :task="task"
        show-detail
        @download="downloadAudio"
        @copy="handleCopy"
        @delete="handleDelete"
      />
    </div>

    <div v-else class="text-center py-16 text-gray-500">
      <UIcon name="i-heroicons-inbox" class="w-20 h-20 mx-auto mb-4" />
      <p class="text-lg">暂无转写记录</p>
      <p class="text-sm mb-4">上传音频文件开始转写</p>
      <UButton to="/" variant="soft">上传音频</UButton>
    </div>
  </div>
</template>

<script setup lang="ts">
const toast = useToast()
const { tasks, isPolling, downloadAudio, copyText, removeTask, refreshTasks } = useTranscription()

const handleCopy = async (text: string) => {
  try { await copyText(text); toast.add({ title: "已复制", color: "success" }) }
  catch { toast.add({ title: "复制失败", color: "error" }) }
}

const handleDelete = async (taskId: string) => {
  try { await removeTask(taskId); toast.add({ title: "已删除", color: "success" }) }
  catch { toast.add({ title: "删除失败", color: "error" }) }
}
</script>
