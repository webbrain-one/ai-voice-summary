<script setup lang="ts">
import {
  Loader2,
  Pause,
  Play,
  X,
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'

const { currentTask, isPlaying, isLoading, currentTime, duration, pause, resume, stop, seek } = useAudioPlayer()

const isVisible = computed(() => !!currentTask.value)

// 格式化时间 (ms -> mm:ss)
function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

// 进度条值 (0-100)
const progressValue = computed(() => {
  if (!duration.value)
    return [0]
  return [(currentTime.value / duration.value) * 100]
})

// 处理进度条拖拽
function handleSeek(value: number[] | undefined) {
  if (duration.value && value && value[0] !== undefined) {
    const newTime = (value[0] / 100) * duration.value
    seek(newTime)
  }
}

// 播放/暂停切换
async function togglePlay() {
  if (isPlaying.value) {
    pause()
  }
  else {
    await resume()
  }
}

// 任务标题
const taskTitle = computed(() => {
  return currentTask.value?.result?.title || currentTask.value?.fileName || '未知音频'
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-transform duration-300 ease-out"
      enter-from-class="translate-y-full"
      enter-to-class="translate-y-0"
      leave-active-class="transition-transform duration-200 ease-in"
      leave-from-class="translate-y-0"
      leave-to-class="translate-y-full"
    >
      <div
        v-if="isVisible"
        class="fixed bottom-0 left-0 right-0 z-50 h-16 glass-subtle border-t border-border/50 px-4 sm:px-6"
      >
        <div class="h-full max-w-5xl mx-auto flex items-center gap-3 sm:gap-4">
          <!-- 播放/暂停按钮 -->
          <Button
            variant="ghost"
            size="icon"
            class="h-10 w-10 rounded-full shrink-0"
            :disabled="isLoading"
            @click="togglePlay"
          >
            <Loader2 v-if="isLoading" class="w-5 h-5 animate-spin" />
            <Pause v-else-if="isPlaying" class="w-5 h-5" />
            <Play v-else class="w-5 h-5" />
          </Button>

          <!-- 标题 -->
          <div class="min-w-0 w-24 sm:w-40 shrink-0">
            <p class="text-sm font-medium truncate" :title="taskTitle">
              {{ taskTitle }}
            </p>
          </div>

          <!-- 进度条 -->
          <div class="flex-1 flex items-center gap-3">
            <span class="text-xs text-muted-foreground tabular-nums w-10 text-right shrink-0">
              {{ formatTime(currentTime) }}
            </span>
            <Slider
              :model-value="progressValue"
              :max="100"
              :step="0.1"
              class="flex-1"
              @update:model-value="handleSeek"
            />
            <span class="text-xs text-muted-foreground tabular-nums w-10 shrink-0">
              {{ formatTime(duration) }}
            </span>
          </div>

          <!-- 关闭按钮 -->
          <Button
            variant="ghost"
            size="icon"
            class="h-8 w-8 rounded-full shrink-0 text-muted-foreground hover:text-foreground"
            title="关闭播放器"
            @click="stop"
          >
            <X class="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
