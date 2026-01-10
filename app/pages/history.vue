<script setup lang="ts">
import { Inbox, Loader2, RefreshCw, Upload } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast/use-toast'

const { toast } = useToast()
const { tasks, isPolling, downloadAudio, copyText, removeTask, refreshTasks } = useTranscription()

async function handleCopy(text: string) {
  try {
    await copyText(text)
    toast({ title: '已复制到剪贴板' })
  }
  catch { toast({ title: '复制失败', variant: 'destructive' }) }
}

async function handleDelete(taskId: string) {
  try {
    await removeTask(taskId)
    toast({ title: '已删除' })
  }
  catch { toast({ title: '删除失败', variant: 'destructive' }) }
}
</script>

<template>
  <div class="max-w-3xl mx-auto pb-20">
    <!-- 页面标题 -->
    <div class="py-8 sm:py-16 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl sm:text-4xl font-bold tracking-tight">
          历史记录
        </h1>
        <p class="mt-2 sm:mt-3 text-sm sm:text-base text-muted-foreground">
          查看和管理所有转写任务
        </p>
      </div>
      <div class="flex items-center gap-2 sm:gap-3">
        <span v-if="isPolling" class="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-muted-foreground">
          <Loader2 class="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
          <span class="hidden sm:inline">同步中</span>
        </span>
        <Button
          variant="outline"
          size="sm"
          class="h-8 sm:h-9 rounded-lg sm:rounded-xl text-xs sm:text-sm"
          :disabled="isPolling"
          @click="refreshTasks"
        >
          <RefreshCw class="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" :class="{ 'animate-spin': isPolling }" />
          刷新
        </Button>
      </div>
    </div>

    <!-- 任务列表 -->
    <div v-if="tasks.length > 0" class="space-y-3 sm:space-y-4">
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

    <!-- 空状态 -->
    <div v-else class="py-16 sm:py-24 text-center">
      <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-muted/50 flex items-center justify-center mx-auto mb-4 sm:mb-6">
        <Inbox class="w-8 h-8 sm:w-10 sm:h-10 text-muted-foreground" />
      </div>
      <p class="text-base sm:text-lg font-medium">
        暂无转写记录
      </p>
      <p class="text-sm sm:text-base text-muted-foreground mt-1 sm:mt-2 mb-6 sm:mb-8">
        上传音频文件开始你的第一次转写
      </p>
      <Button as-child size="lg" class="h-10 sm:h-12 px-6 sm:px-8 rounded-lg sm:rounded-xl text-sm sm:text-base">
        <NuxtLink to="/" class="flex items-center gap-2">
          <Upload class="w-4 h-4 sm:w-5 sm:h-5" />
          上传音频
        </NuxtLink>
      </Button>
    </div>
  </div>
</template>
