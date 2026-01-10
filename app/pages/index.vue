<script setup lang="ts">
import {
  ArrowRight,
  Inbox,
  Key,
  Link,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-vue-next'
import { useToast } from '@/components/ui/toast/use-toast'

const { toast } = useToast()
const { tasks, isUploading, isPolling, isConfigured, submitFile, submitByUrl, downloadAudio, copyText, removeTask } = useTranscription()

const MAX_FILE_SIZE = 1024 * 1024 * 1024 // 1GB
const MAX_DURATION = 2 * 60 * 60 // 2 hours in seconds

const fileInputRef = ref<HTMLInputElement>()
const isDragging = ref(false)
const showUrlInput = ref(false)
const audioUrl = ref('')
const recentTasks = computed(() => tasks.value.slice(0, 5))

// Trim dialog state
const showTrimDialog = ref(false)
const pendingFile = ref<File | null>(null)
const pendingFileDuration = ref(0)
const trimReason = ref<'size' | 'duration' | 'both'>('duration')

/**
 * Get media file duration using Audio/Video element
 */
async function getFileDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const isVideo = file.type.startsWith('video/')
    const media = isVideo ? document.createElement('video') : new Audio()

    media.preload = 'metadata'

    media.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(media.duration)
    }

    media.onerror = () => {
      URL.revokeObjectURL(url)
      // If we can't get duration, assume it's okay (let backend handle it)
      resolve(0)
    }

    media.src = url
  })
}

function triggerUpload() {
  if (!isConfigured.value) {
    toast({ title: '请先配置凭证', description: '前往设置页面配置 AppId 和 Token', variant: 'destructive' })
    return
  }
  fileInputRef.value?.click()
}

async function handleFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) {
    await processFile(file);
    (e.target as HTMLInputElement).value = ''
  }
}

async function handleDrop(e: DragEvent) {
  isDragging.value = false
  if (!isConfigured.value) {
    toast({ title: '请先配置凭证', description: '前往设置页面配置 AppId 和 Token', variant: 'destructive' })
    return
  }
  const file = e.dataTransfer?.files?.[0]
  if (file)
    await processFile(file)
}

async function processFile(file: File) {
  const audioTypes = ['audio/', 'video/mp4', 'video/avi', 'video/x-msvideo', 'video/quicktime']
  const isValid = audioTypes.some(type => file.type.startsWith(type))

  if (!isValid) {
    toast({ title: '请选择音频或视频文件', variant: 'destructive' })
    return
  }

  // Check file size
  const isSizeExceeded = file.size > MAX_FILE_SIZE

  // Check duration
  let duration = 0
  try {
    duration = await getFileDuration(file)
  }
  catch {
    // If we can't get duration, proceed (backend will validate)
  }

  const isDurationExceeded = duration > 0 && duration > MAX_DURATION

  // If either limit is exceeded, open trim dialog
  if (isSizeExceeded || isDurationExceeded) {
    pendingFile.value = file
    pendingFileDuration.value = duration || MAX_DURATION // Use MAX_DURATION as fallback
    trimReason.value = isSizeExceeded && isDurationExceeded
      ? 'both'
      : isSizeExceeded
        ? 'size'
        : 'duration'
    showTrimDialog.value = true
    return
  }

  // All checks passed, submit
  try {
    await submitFile(file)
    toast({ title: '提交成功', description: '正在转写中...' })
  }
  catch (error: any) {
    toast({ title: '提交失败', description: error.message, variant: 'destructive' })
  }
}

/**
 * Handle trimmed file from TrimDialog
 */
async function handleTrimmedFile(file: File) {
  showTrimDialog.value = false
  pendingFile.value = null
  pendingFileDuration.value = 0

  // Re-validate the trimmed file
  await processFile(file)
}

async function handleUrlSubmit() {
  if (!audioUrl.value.trim()) {
    toast({ title: '请输入音频文件 URL', variant: 'destructive' })
    return
  }

  try {
    // eslint-disable-next-line no-new
    new URL(audioUrl.value)
  }
  catch {
    toast({ title: '请输入有效的 URL', variant: 'destructive' })
    return
  }

  try {
    await submitByUrl(audioUrl.value.trim())
    toast({ title: '提交成功', description: '正在转写中...' })
    audioUrl.value = ''
    showUrlInput.value = false
  }
  catch (error: any) {
    toast({ title: '提交失败', description: error.message, variant: 'destructive' })
  }
}

async function handleCopy(text: string) {
  try {
    await copyText(text)
    toast({ title: '已复制' })
  }
  catch { toast({ title: '复制失败', variant: 'destructive' }) }
}
</script>

<template>
  <div class="max-w-3xl mx-auto pb-20">
    <!-- Hero Section -->
    <div class="text-center py-8 sm:py-16 space-y-4 sm:space-y-6">
      <div class="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-muted/60 text-xs sm:text-sm text-muted-foreground mb-2 sm:mb-4">
        <Sparkles class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        AI 驱动的语音识别
      </div>
      <h1 class="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
        音频转写
      </h1>
      <p class="text-base sm:text-xl text-muted-foreground max-w-lg mx-auto leading-relaxed px-4 sm:px-0">
        上传音视频文件，快速获取文字转写和智能总结
      </p>
    </div>

    <!-- Alert -->
    <ClientOnly>
      <div v-if="!isConfigured" class="mb-6 sm:mb-10 p-4 sm:p-5 rounded-xl sm:rounded-2xl glass-subtle flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
        <div class="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-foreground/5 flex items-center justify-center shrink-0">
          <Key class="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
        </div>
        <div class="flex-1 space-y-1 sm:space-y-2">
          <h3 class="font-medium text-sm sm:text-base">
            需要配置凭证
          </h3>
          <p class="text-xs sm:text-sm text-muted-foreground">
            请先配置火山引擎的 AppId 和 Token 才能开始使用转写功能。
          </p>
        </div>
        <Button as-child variant="outline" size="sm" class="shrink-0 rounded-lg sm:rounded-xl w-full sm:w-auto">
          <NuxtLink to="/settings">
            前往配置
          </NuxtLink>
        </Button>
      </div>
    </ClientOnly>

    <!-- 上传区域 - 液态玻璃风格 -->
    <div
      class="relative rounded-3xl transition-all duration-500 cursor-pointer overflow-hidden"
      :class="[
        isDragging
          ? 'ring-2 ring-foreground/20 scale-[1.02]'
          : 'hover:ring-1 hover:ring-foreground/10',
        isUploading ? 'opacity-60 pointer-events-none' : '',
      ]"
      @dragover.prevent="isDragging = true"
      @dragleave="isDragging = false"
      @drop.prevent="handleDrop"
      @click="triggerUpload"
    >
      <!-- 背景 -->
      <div class="absolute inset-0 glass-subtle" />

      <!-- 内容 -->
      <div class="relative py-12 sm:py-20 px-4 sm:px-8">
        <input ref="fileInputRef" type="file" accept="audio/*,video/*" class="hidden" @change="handleFileSelect">

        <div class="flex flex-col items-center text-center space-y-4 sm:space-y-6">
          <!-- 图标 -->
          <div
            class="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl bg-foreground flex items-center justify-center transition-all duration-500"
            :class="[
              isDragging ? 'scale-110 rotate-3' : 'group-hover:scale-105',
              isUploading ? 'animate-pulse' : '',
            ]"
          >
            <Loader2 v-if="isUploading" class="w-7 h-7 sm:w-10 sm:h-10 text-background animate-spin" />
            <Upload v-else class="w-7 h-7 sm:w-10 sm:h-10 text-background" />
          </div>

          <!-- 文字 -->
          <div class="space-y-1 sm:space-y-2">
            <h3 class="text-lg sm:text-2xl font-semibold">
              {{ isUploading ? '正在上传...' : '拖拽或点击上传' }}
            </h3>
            <p class="text-sm sm:text-base text-muted-foreground">
              {{ isUploading ? '文件正在处理中，请稍候' : 'MP3, WAV, M4A, MP4 等格式，最大 1GB' }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- URL 输入 -->
    <div class="mt-6 flex justify-center">
      <button
        class="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        @click="showUrlInput = !showUrlInput"
      >
        <X v-if="showUrlInput" class="w-4 h-4" />
        <Link v-else class="w-4 h-4" />
        {{ showUrlInput ? '关闭' : '或使用文件 URL' }}
      </button>
    </div>

    <div v-if="showUrlInput" class="mt-6 p-6 rounded-2xl glass-subtle animate-in slide-up space-y-4">
      <div class="text-sm text-muted-foreground">
        输入可公开访问的音视频文件直链
      </div>
      <div class="flex flex-col sm:flex-row gap-3">
        <Input
          v-model="audioUrl"
          placeholder="https://example.com/audio.mp3"
          :disabled="!isConfigured || isUploading"
          class="h-12 rounded-xl bg-background/50 flex-1"
        />
        <Button
          :disabled="!isConfigured || !audioUrl.trim() || isUploading"
          size="lg"
          class="h-12 px-8 rounded-xl whitespace-nowrap"
          @click="handleUrlSubmit"
        >
          <Loader2 v-if="isUploading" class="mr-2 h-4 w-4 animate-spin" />
          <span>{{ isUploading ? '提交中...' : '开始转写' }}</span>
        </Button>
      </div>
    </div>

    <!-- 最近转写 -->
    <div v-if="recentTasks.length > 0" class="mt-10 sm:mt-16 space-y-4 sm:space-y-6">
      <div class="flex items-center justify-between">
        <h2 class="text-xl sm:text-2xl font-semibold">
          最近转写
        </h2>
        <div class="flex items-center gap-2 sm:gap-3">
          <span v-if="isPolling" class="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-muted-foreground">
            <Loader2 class="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
            <span class="hidden sm:inline">同步中</span>
          </span>
          <NuxtLink
            to="/history"
            class="text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
          >
            查看全部
            <ArrowRight class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </NuxtLink>
        </div>
      </div>

      <div class="space-y-3 sm:space-y-4">
        <TaskCard
          v-for="task in recentTasks"
          :key="task.id"
          :task="task"
          @download="downloadAudio"
          @copy="handleCopy"
          @delete="removeTask"
        />
      </div>
    </div>

    <!-- 空状态 -->
    <ClientOnly>
      <div v-if="isConfigured && recentTasks.length === 0" class="mt-10 sm:mt-16 py-12 sm:py-16 text-center">
        <div class="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4 sm:mb-6">
          <Inbox class="w-6 h-6 sm:w-8 sm:h-8 text-muted-foreground" />
        </div>
        <p class="text-sm sm:text-base text-muted-foreground">
          暂无转写记录
        </p>
      </div>
    </ClientOnly>

    <!-- Trim Dialog -->
    <TrimDialog
      v-model:open="showTrimDialog"
      :file="pendingFile"
      :file-duration="pendingFileDuration"
      :reason="trimReason"
      @trimmed="handleTrimmedFile"
    />
  </div>
</template>
