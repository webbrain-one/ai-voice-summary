<script setup lang="ts">
import type { Task } from '~/types'
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  LocateFixed,
  Maximize2,
  Pause,
  Play,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-vue-next'
import { marked } from 'marked'
import { Alert, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast/use-toast'
import { Typography } from '@/components/ui/typography'

const props = defineProps<{ task: Task, showDetail?: boolean }>()

defineEmits<{
  (e: 'download', taskId: string): void
  (e: 'delete', taskId: string): void
  (e: 'copy', text: string): void
}>()

const localTask = ref<Task>(cloneTask(props.task))

const { updateSpeakerName } = useTranscription()
const { toast } = useToast()
const { play, isPlayingTask, isCurrentTask, currentTime, isLoading: isAudioLoading } = useAudioPlayer()

// 是否有音频源可播放
const hasAudioSource = computed(() => !!(localTask.value.audioBlob || localTask.value.fileUrl))

// 当前任务是否正在播放
const isCurrentTaskPlaying = computed(() => isPlayingTask(localTask.value.id))

// 当前任务是否是播放器的当前任务
const isThisCurrentTask = computed(() => isCurrentTask(localTask.value.id))

// 深拷贝任务对象
function cloneTask(task: Task): Task {
  return {
    ...task,
    speakerNames: task.speakerNames ? { ...task.speakerNames } : undefined,
    result: task.result ? { ...task.result } : undefined,
  }
}

// 监听 props.task 变化
watch(() => props.task, (newTask) => {
  localTask.value = cloneTask(newTask)
}, { deep: true })

const expanded = ref(false)
const activeTab = ref<'transcription' | 'summary' | 'segments'>('summary') // 默认显示 AI 总结
const isFullscreen = ref(false)
const isRenameOpen = ref(false)
const editingSpeakerId = ref<string | null>(null)
const editingSpeakerName = ref('')

// 说话人过滤
const selectedSpeaker = ref<string | null>(null)
// 只看 TA 模式
const onlyShowSelected = ref(false)

// 播放相关：计算当前活跃的 segment 索引
const activeSegmentIndex = computed(() => {
  if (!isThisCurrentTask.value || !localTask.value.result?.segments)
    return -1
  const currentTimeMs = currentTime.value
  return localTask.value.result.segments.findIndex(
    seg => seg.start <= currentTimeMs && seg.end >= currentTimeMs,
  )
})

// 用户是否正在手动交互（滚动等）
const isUserInteracting = ref(false)
let interactionTimeout: ReturnType<typeof setTimeout> | null = null

// segment refs for scrolling
const segmentRefs = ref<(HTMLElement | null)[]>([])

// 检测用户手动滚动
function onSegmentsScroll() {
  if (isCurrentTaskPlaying.value) {
    isUserInteracting.value = true
    // 5秒后自动恢复自动滚动
    if (interactionTimeout)
      clearTimeout(interactionTimeout)
    interactionTimeout = setTimeout(() => {
      isUserInteracting.value = false
    }, 5000)
  }
}

// 回到播放位置
function scrollToCurrentSegment() {
  isUserInteracting.value = false
  if (interactionTimeout)
    clearTimeout(interactionTimeout)
  nextTick(() => {
    if (activeSegmentIndex.value >= 0 && segmentRefs.value[activeSegmentIndex.value]) {
      segmentRefs.value[activeSegmentIndex.value]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
}

// 点击 segment 跳转播放
const { seek } = useAudioPlayer()
function seekToSegment(startTime: number) {
  seek(startTime)
}

// 监听 activeSegmentIndex 变化，自动滚动
watch(activeSegmentIndex, (newIndex) => {
  if (newIndex >= 0 && !isUserInteracting.value && segmentRefs.value[newIndex]) {
    segmentRefs.value[newIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
})

// 说话人颜色映射
const speakerColors = [
  { bg: 'bg-blue-400', text: 'text-blue-400', underline: 'decoration-blue-400' },
  { bg: 'bg-green-400', text: 'text-green-400', underline: 'decoration-green-400' },
  { bg: 'bg-orange-400', text: 'text-orange-400', underline: 'decoration-orange-400' },
  { bg: 'bg-purple-400', text: 'text-purple-400', underline: 'decoration-purple-400' },
  { bg: 'bg-pink-400', text: 'text-pink-400', underline: 'decoration-pink-400' },
  { bg: 'bg-cyan-400', text: 'text-cyan-400', underline: 'decoration-cyan-400' },
  { bg: 'bg-yellow-400', text: 'text-yellow-400', underline: 'decoration-yellow-400' },
  { bg: 'bg-red-400', text: 'text-red-400', underline: 'decoration-red-400' },
]

// 获取所有唯一的说话人 ID
const uniqueSpeakerIds = computed(() => {
  const segments = localTask.value.result?.segments
  if (!segments)
    return []
  const speakers = new Set<string>()
  segments.forEach((seg) => {
    if (seg.speaker)
      speakers.add(seg.speaker)
  })
  return Array.from(speakers).sort()
})

// 获取说话人显示名称
function getSpeakerDisplayName(speakerId: string) {
  // 优先使用用户自定义名称
  if (localTask.value.speakerNames?.[speakerId]) {
    return localTask.value.speakerNames[speakerId]
  }
  // 其次使用 API 返回的 speakerName
  const segmentName = localTask.value.result?.segments?.find(s => s.speaker === speakerId)?.speakerName
  if (segmentName) {
    return segmentName
  }
  // 最后使用 "说话人 X" 格式
  const index = uniqueSpeakerIds.value.indexOf(speakerId)
  return `说话人 ${index + 1}`
}

// 获取说话人头像文字（有映射名称显示首字，否则显示空）
function getSpeakerAvatarText(speakerId: string) {
  const customName = localTask.value.speakerNames?.[speakerId]
  if (customName) {
    return customName.charAt(0)
  }
  return ''
}

// 获取说话人颜色
function getSpeakerColor(speakerId: string) {
  const index = uniqueSpeakerIds.value.indexOf(speakerId)
  return speakerColors[index % speakerColors.length]
}

// 过滤后的分段
const filteredSegments = computed(() => {
  const segments = localTask.value.result?.segments
  if (!segments)
    return []

  // 处理说话人名称显示
  const segmentsWithNames = segments.map(seg => ({
    ...seg,
    displayName: seg.speaker ? getSpeakerDisplayName(seg.speaker) : '',
  }))

  // 如果开启了"只看 TA"模式且有选中说话人
  if (onlyShowSelected.value && selectedSpeaker.value) {
    return segmentsWithNames.filter(seg => seg.speaker === selectedSpeaker.value)
  }

  return segmentsWithNames
})

// 切换说话人选中状态
function toggleSpeaker(speakerId: string) {
  if (selectedSpeaker.value === speakerId) {
    // 如果已经选中，再次点击取消选中
    selectedSpeaker.value = null
    onlyShowSelected.value = false
  }
  else {
    // 选中新的说话人
    selectedSpeaker.value = speakerId
    onlyShowSelected.value = false // 切换说话人时重置"只看 TA"状态
  }
}

// 切换"只看 TA"模式
function toggleOnlyShow() {
  if (!selectedSpeaker.value)
    return
  onlyShowSelected.value = !onlyShowSelected.value
}

// 开始重命名
function startRename(speakerId: string) {
  editingSpeakerId.value = speakerId
  editingSpeakerName.value = getSpeakerDisplayName(speakerId)
  isRenameOpen.value = true
}

// 保存重命名
async function saveRename() {
  if (!editingSpeakerId.value || !editingSpeakerName.value.trim())
    return

  try {
    const newName = editingSpeakerName.value.trim()
    await updateSpeakerName(localTask.value.id, editingSpeakerId.value, newName)
    // 立即更新本地状态
    if (!localTask.value.speakerNames) {
      localTask.value.speakerNames = {}
    }
    localTask.value.speakerNames[editingSpeakerId.value] = newName
    isRenameOpen.value = false
    editingSpeakerId.value = null
    toast({ title: '重命名成功' })
  }
  catch {
    toast({ title: '重命名失败', variant: 'destructive' })
  }
}

const statusText = computed(() => {
  const map: Record<string, string> = { completed: '已完成', failed: '失败', processing: '处理中', pending: '等待中' }
  return map[localTask.value.status] || '未知'
})

const hasSummary = computed(() => !!localTask.value.result?.summary)
const hasSegments = computed(() => !!localTask.value.result?.segments?.length)

function formatFileSize(bytes: number): string {
  if (!bytes)
    return ''
  if (bytes < 1024)
    return `${bytes} B`
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatTime(ts: number): string {
  const date = new Date(ts)
  const now = new Date()
  const diff = now.getTime() - ts
  if (diff < 60000)
    return '刚刚'
  if (diff < 3600000)
    return `${Math.floor(diff / 60000)} 分钟前`
  if (date.toDateString() === now.toDateString())
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

// 将 markdown 格式的总结转换为 HTML
const renderedSummary = computed(() => {
  if (!localTask.value.result?.summary)
    return ''
  return marked.parse(localTask.value.result.summary)
})
</script>

<template>
  <div class="rounded-xl sm:rounded-2xl glass-subtle overflow-hidden group transition-all duration-300 hover:shadow-lg hover:shadow-black/5">
    <!-- 头部 -->
    <div class="p-3 sm:p-5 flex items-start gap-3 sm:gap-4">
      <!-- 状态指示器 -->
      <div
        class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 transition-colors"
        :class="{
          'bg-foreground text-background': localTask.status === 'completed',
          'bg-red-500 text-white': localTask.status === 'failed',
          'bg-muted': localTask.status === 'processing' || localTask.status === 'pending',
        }"
      >
        <Check v-if="localTask.status === 'completed'" class="w-5 h-5 sm:w-6 sm:h-6" />
        <X v-else-if="localTask.status === 'failed'" class="w-5 h-5 sm:w-6 sm:h-6" />
        <Loader2 v-else class="w-5 h-5 sm:w-6 sm:h-6 animate-spin text-muted-foreground" />
      </div>

      <!-- 信息 -->
      <div class="flex-1 min-w-0 space-y-0.5 sm:space-y-1">
        <h3 class="font-semibold text-sm sm:text-base truncate" :title="localTask.result?.title || localTask.fileName">
          {{ localTask.result?.title || localTask.fileName }}
        </h3>
        <!-- 源文件名作为副标题 -->
        <div v-if="localTask.result?.title && localTask.result?.title !== localTask.fileName" class="text-xs text-muted-foreground truncate" :title="localTask.fileName">
          {{ localTask.fileName }}
        </div>
        <div class="flex flex-wrap items-center gap-x-2 sm:gap-x-4 gap-y-0.5 sm:gap-y-1 text-xs sm:text-sm text-muted-foreground">
          <span v-if="localTask.fileSize">{{ formatFileSize(localTask.fileSize) }}</span>
          <span v-if="localTask.result?.duration">{{ formatDuration(localTask.result.duration) }}</span>
          <span v-if="uniqueSpeakerIds.length > 0">共 {{ uniqueSpeakerIds.length }} 人参会</span>
          <span>{{ formatTime(localTask.createdAt) }}</span>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="flex items-center gap-0.5 sm:gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
        <!-- 播放按钮 -->
        <Button
          v-if="localTask.status === 'completed' && hasAudioSource"
          variant="ghost"
          size="icon"
          class="h-8 w-8 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl"
          :class="{ 'bg-primary/10 text-primary': isCurrentTaskPlaying }"
          :title="isCurrentTaskPlaying ? '暂停' : '播放'"
          :disabled="isThisCurrentTask && isAudioLoading"
          @click="play(localTask)"
        >
          <Loader2 v-if="isThisCurrentTask && isAudioLoading" class="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
          <Pause v-else-if="isCurrentTaskPlaying" class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <Play v-else class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </Button>
        <Button
          v-if="localTask.status === 'completed' && localTask.result"
          variant="ghost"
          size="icon"
          class="h-8 w-8 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl"
          title="查看详情"
          @click="isFullscreen = true"
        >
          <Maximize2 class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </Button>
        <Button
          v-if="localTask.audioBlob || localTask.fileUrl"
          variant="ghost"
          size="icon"
          class="h-8 w-8 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl hidden sm:flex"
          title="下载"
          @click="$emit('download', localTask.id)"
        >
          <Download class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </Button>
        <!-- 移除了复制按钮 -->
        <AlertDialog>
          <AlertDialogTrigger as-child>
            <Button
              variant="ghost"
              size="icon"
              class="h-8 w-8 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl text-muted-foreground hover:text-red-500 hover:bg-red-500/10"
              title="删除"
            >
              <Trash2 class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认删除任务？</AlertDialogTitle>
              <AlertDialogDescription>
                此操作将永久删除该任务及其所有转写记录，无法恢复。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction class="bg-destructive text-destructive-foreground hover:bg-destructive/90" @click="$emit('delete', localTask.id)">
                确认删除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>

    <!-- 进度条 -->
    <div v-if="localTask.status === 'processing' || localTask.status === 'pending'" class="px-3 sm:px-5 pb-3 sm:pb-5">
      <div class="flex justify-between text-xs text-muted-foreground mb-1.5 sm:mb-2">
        <span>{{ statusText }}</span>
        <span>{{ localTask.progress || 0 }}%</span>
      </div>
      <Progress :model-value="localTask.progress || 0" class="h-1" />
    </div>

    <!-- 错误 -->
    <div v-if="localTask.status === 'failed' && localTask.error" class="px-3 sm:px-5 pb-3 sm:pb-5">
      <Alert variant="destructive" class="rounded-lg sm:rounded-xl">
        <AlertCircle class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <AlertTitle class="text-xs sm:text-sm">
          {{ localTask.error }}
        </AlertTitle>
      </Alert>
    </div>

    <!-- 内容 -->
    <div v-if="localTask.status === 'completed' && localTask.result" class="px-3 sm:px-5 pb-3 sm:pb-5">
      <Tabs v-model="activeTab" class="w-full">
        <TabsList v-if="hasSummary || hasSegments" class="w-full justify-start bg-muted/30 p-1 rounded-xl">
          <TabsTrigger v-if="hasSummary" value="summary" class="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
            AI 总结
          </TabsTrigger>
          <TabsTrigger value="transcription" class="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
            转写文本
          </TabsTrigger>
          <TabsTrigger v-if="hasSegments" value="segments" class="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
            分段
          </TabsTrigger>
        </TabsList>

        <!-- AI 总结 -->
        <TabsContent v-if="hasSummary" value="summary" class="mt-4">
          <div class="p-2 rounded-2xl bg-muted/30 relative">
            <Button
              variant="ghost"
              size="icon"
              class="absolute top-3 right-3 h-8 w-8 rounded-lg"
              title="复制总结"
              @click="$emit('copy', localTask.result!.summary!)"
            >
              <Copy class="w-4 h-4" />
            </Button>
            <div class="flex items-center gap-2 mb-4 text-sm font-medium">
              <Sparkles class="w-4 h-4" />
              智能总结
            </div>
            <Typography class="text-foreground/80">
              <div v-html="renderedSummary" />
            </Typography>
          </div>
        </TabsContent>

        <!-- 转写文本 -->
        <TabsContent value="transcription" class="mt-4">
          <div class="relative group/trans">
            <Button
              variant="outline"
              size="sm"
              class="absolute top-0 right-0 h-7 text-xs opacity-0 group-hover/trans:opacity-100 transition-opacity z-10"
              @click="$emit('copy', localTask.result!.text)"
            >
              <Copy class="w-3 h-3 mr-1" />
              复制全文
            </Button>
            <p
              class="text-sm leading-7 text-foreground/80 p-2 whitespace-pre-wrap"
              :class="{ 'line-clamp-6': !expanded && !showDetail && localTask.result.text.length > 300 }"
            >
              <template v-if="hasSegments">
                <span
                  v-for="(seg, i) in localTask.result.segments"
                  :key="i"
                  :class="{ 'bg-primary/20 rounded px-0.5': isThisCurrentTask && activeSegmentIndex === i }"
                  class="transition-colors duration-300"
                >{{ seg.text }}{{ i < localTask.result.segments!.length - 1 ? '\n' : '' }}</span>
              </template>
              <template v-else>
                {{ localTask.result.text }}
              </template>
            </p>
            <div
              v-if="!showDetail && localTask.result.text.length > 300 && !expanded"
              class="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-background/80 to-transparent pointer-events-none"
            />
          </div>
          <button
            v-if="!showDetail && localTask.result.text.length > 300"
            class="mt-3 text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
            @click="expanded = !expanded"
          >
            {{ expanded ? "收起" : "展开全部" }}
            <ChevronUp v-if="expanded" class="w-4 h-4" />
            <ChevronDown v-else class="w-4 h-4" />
          </button>
        </TabsContent>

        <!-- 分段详情 -->
        <TabsContent v-if="hasSegments" value="segments" class="mt-4">
          <!-- 说话人过滤器 -->
          <div v-if="uniqueSpeakerIds.length > 1" class="mb-4">
            <div class="flex flex-wrap items-center gap-2">
              <!-- 说话人标签列表 -->
              <div
                v-for="speakerId in uniqueSpeakerIds"
                :key="speakerId"
                class="inline-flex items-center gap-1.5 h-7 pl-1.5 pr-2 rounded-full text-xs font-medium transition-all cursor-pointer border"
                :class="[
                  selectedSpeaker === speakerId
                    ? `${getSpeakerColor(speakerId)?.bg} text-white border-transparent`
                    : 'bg-muted/40 text-foreground/80 border-border/50 hover:bg-muted/60',
                  onlyShowSelected && selectedSpeaker !== speakerId ? 'opacity-30' : '',
                ]"
                @click="toggleSpeaker(speakerId)"
              >
                <span
                  class="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                  :class="selectedSpeaker === speakerId ? 'bg-white/25' : `${getSpeakerColor(speakerId)?.bg}`"
                >
                  <User class="w-3 h-3 text-white" />
                </span>
                <span class="max-w-[100px] truncate">{{ getSpeakerDisplayName(speakerId) }}</span>
                <!-- 编辑按钮 -->
                <Popover>
                  <PopoverTrigger as-child>
                    <button
                      class="ml-0.5 p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
                      :class="selectedSpeaker === speakerId ? 'text-white/80 hover:text-white' : 'text-muted-foreground hover:text-foreground'"
                      @click.stop="startRename(speakerId)"
                    >
                      <Edit2 class="w-3 h-3" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent v-if="editingSpeakerId === speakerId" class="w-56 p-3" @click.stop>
                    <div class="space-y-2">
                      <div class="text-xs font-medium text-muted-foreground">
                        重命名说话人
                      </div>
                      <div class="flex gap-2">
                        <Input
                          v-model="editingSpeakerName"
                          class="h-8 text-sm"
                          placeholder="输入名称"
                          @keydown.enter="saveRename"
                        />
                        <Button size="sm" class="h-8 px-3" @click="saveRename">
                          <Check class="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              <!-- 分隔线 -->
              <div v-if="selectedSpeaker" class="w-px h-5 bg-border/50" />

              <!-- 只看 TA / 显示全部 切换 -->
              <button
                v-if="selectedSpeaker"
                class="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-medium transition-all border"
                :class="onlyShowSelected
                  ? 'bg-primary text-primary-foreground border-transparent'
                  : 'bg-transparent text-muted-foreground border-border/50 hover:bg-muted/40'"
                @click="toggleOnlyShow"
              >
                <component :is="onlyShowSelected ? Eye : EyeOff" class="w-3.5 h-3.5" />
                {{ onlyShowSelected ? '显示全部' : '只看 TA' }}
              </button>
            </div>
          </div>

          <div class="space-y-2 max-h-[400px] overflow-y-auto relative" @scroll="onSegmentsScroll">
            <!-- 回到播放位置按钮 -->
            <Button
              v-if="isUserInteracting && isCurrentTaskPlaying"
              variant="secondary"
              size="sm"
              class="sticky top-2 left-full -translate-x-full shadow-lg z-10 gap-1.5"
              @click="scrollToCurrentSegment"
            >
              <LocateFixed class="w-4 h-4" />
              回到播放位置
            </Button>
            <div
              v-for="(seg, i) in filteredSegments"
              :key="i"
              :ref="el => segmentRefs[i] = el as HTMLElement"
              class="flex gap-3 p-3 rounded-xl transition-all group relative"
              :class="[
                selectedSpeaker && seg.speaker !== selectedSpeaker && !onlyShowSelected ? 'opacity-40' : '',
                isThisCurrentTask && activeSegmentIndex === i ? 'bg-primary/10 border-l-4 border-primary' : 'hover:bg-muted/30',
              ]"
            >
              <button
                class="font-mono text-xs px-2 py-1 rounded-lg h-fit shrink-0 transition-colors"
                :class="isThisCurrentTask && activeSegmentIndex === i ? 'bg-primary text-primary-foreground' : 'text-muted-foreground bg-muted/50 hover:bg-muted'"
                :title="isThisCurrentTask ? '点击跳转到此处' : ''"
                @click="seekToSegment(seg.start)"
              >
                {{ formatDuration(seg.start) }}
              </button>
              <div class="flex-1 min-w-0 space-y-1">
                <div v-if="seg.speaker" class="flex items-center gap-1.5">
                  <span
                    class="w-5 h-5 rounded-full flex items-center justify-center shadow-sm text-[10px] font-medium text-white"
                    :class="getSpeakerColor(seg.speaker)?.bg"
                  >
                    <template v-if="getSpeakerAvatarText(seg.speaker)">{{ getSpeakerAvatarText(seg.speaker) }}</template>
                    <User v-else class="w-3 h-3 text-white" />
                  </span>
                  <span
                    class="text-xs font-medium"
                    :class="getSpeakerColor(seg.speaker)?.text"
                  >
                    {{ seg.displayName }}
                  </span>
                </div>
                <div class="text-sm leading-relaxed text-foreground/80">
                  {{ seg.text }}
                </div>
              </div>

              <!-- 复制按钮 -->
              <Button
                variant="ghost"
                size="icon"
                class="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity bg-background/50 hover:bg-background shadow-sm"
                title="复制这段"
                @click="$emit('copy', seg.text)"
              >
                <Copy class="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>

    <!-- 详情弹窗 -->
    <Dialog v-model:open="isFullscreen">
      <DialogContent class="max-w-4xl w-[95vw] max-h-[90vh] flex flex-col p-0 gap-0 rounded-xl sm:rounded-2xl overflow-hidden">
        <DialogHeader class="shrink-0 p-4 sm:p-6 pb-3 sm:pb-4 border-b border-border/50">
          <div class="flex items-center gap-2 sm:gap-3 pr-8">
            <div
              class="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0"
              :class="{
                'bg-foreground text-background': localTask.status === 'completed',
                'bg-red-500 text-white': localTask.status === 'failed',
              }"
            >
              <Check v-if="localTask.status === 'completed'" class="w-4 h-4 sm:w-5 sm:h-5" />
              <X v-else-if="localTask.status === 'failed'" class="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div class="flex-1 min-w-0">
              <DialogTitle class="text-base sm:text-lg truncate pr-2">
                {{ localTask.result?.title || localTask.fileName }}
              </DialogTitle>
              <div class="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                <span v-if="localTask.fileSize">{{ formatFileSize(localTask.fileSize) }}</span>
                <span v-if="localTask.result?.duration">{{ formatDuration(localTask.result.duration) }}</span>
              </div>
            </div>
          </div>
          <!-- 复制按钮移到标题下方 -->
          <div v-if="localTask.result?.text" class="flex items-center gap-2 mt-2 pt-2 border-t border-border/30">
            <Button
              variant="outline"
              size="sm"
              class="h-8 rounded-lg text-xs"
              @click="$emit('copy', localTask.result.text)"
            >
              <Copy class="w-3.5 h-3.5 mr-1.5" />
              复制全文
            </Button>
          </div>
        </DialogHeader>

        <!-- 内容区域使用 Tabs -->
        <div class="flex-1 min-h-0 overflow-hidden p-4 sm:p-6 pt-3 sm:pt-4">
          <Tabs v-model="activeTab" class="h-full flex flex-col">
            <TabsList v-if="hasSummary || hasSegments" class="w-fit justify-start bg-muted/30 p-1 rounded-xl shrink-0">
              <TabsTrigger value="transcription" class="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                转写文本
              </TabsTrigger>
              <TabsTrigger v-if="hasSummary" value="summary" class="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                AI 总结
              </TabsTrigger>
              <TabsTrigger v-if="hasSegments" value="segments" class="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                分段
              </TabsTrigger>
            </TabsList>

            <div class="flex-1 min-h-0 overflow-y-auto mt-4">
              <!-- 转写文本 -->
              <TabsContent value="transcription" class="mt-0">
                <p class="text-sm leading-7 text-foreground/80 whitespace-pre-wrap">
                  <template v-if="hasSegments">
                    <span
                      v-for="(seg, i) in localTask.result!.segments"
                      :key="i"
                      :class="{ 'bg-primary/20 rounded px-0.5': isThisCurrentTask && activeSegmentIndex === i }"
                      class="transition-colors duration-300"
                    >{{ seg.text }}{{ i < localTask.result!.segments!.length - 1 ? '\n' : '' }}</span>
                  </template>
                  <template v-else>
                    {{ localTask.result?.text }}
                  </template>
                </p>
              </TabsContent>

              <!-- AI 总结 -->
              <TabsContent v-if="hasSummary" value="summary" class="mt-0">
                <div class="p-5 rounded-2xl bg-muted/30 relative">
                  <Button
                    variant="ghost"
                    size="icon"
                    class="absolute top-3 right-3 h-8 w-8 rounded-lg"
                    title="复制总结"
                    @click="$emit('copy', localTask.result!.summary!)"
                  >
                    <Copy class="w-4 h-4" />
                  </Button>
                  <div class="flex items-center gap-2 mb-4 text-sm font-medium">
                    <Sparkles class="w-4 h-4" />
                    智能总结
                  </div>
                  <Typography class="text-foreground/80">
                    <div v-html="renderedSummary" />
                  </Typography>
                </div>
              </TabsContent>

              <!-- 分段详情 -->
              <TabsContent v-if="hasSegments" value="segments" class="mt-0">
                <!-- 说话人过滤器 -->
                <div v-if="uniqueSpeakerIds.length > 1" class="mb-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <div
                      v-for="speakerId in uniqueSpeakerIds"
                      :key="speakerId"
                      class="inline-flex items-center gap-1.5 h-7 pl-1.5 pr-2 rounded-full text-xs font-medium transition-all cursor-pointer border"
                      :class="[
                        selectedSpeaker === speakerId
                          ? `${getSpeakerColor(speakerId)?.bg} text-white border-transparent`
                          : 'bg-muted/40 text-foreground/80 border-border/50 hover:bg-muted/60',
                        onlyShowSelected && selectedSpeaker !== speakerId ? 'opacity-30' : '',
                      ]"
                      @click="toggleSpeaker(speakerId)"
                    >
                      <span
                        class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-medium text-white"
                        :class="selectedSpeaker === speakerId ? 'bg-white/25' : `${getSpeakerColor(speakerId)?.bg}`"
                      >
                        <template v-if="getSpeakerAvatarText(speakerId)">{{ getSpeakerAvatarText(speakerId) }}</template>
                        <User v-else class="w-3 h-3 text-white" />
                      </span>
                      <span class="max-w-[100px] truncate">{{ getSpeakerDisplayName(speakerId) }}</span>
                      <Popover>
                        <PopoverTrigger as-child>
                          <button
                            class="ml-0.5 p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
                            :class="selectedSpeaker === speakerId ? 'text-white/80 hover:text-white' : 'text-muted-foreground hover:text-foreground'"
                            @click.stop="startRename(speakerId)"
                          >
                            <Edit2 class="w-3 h-3" />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent v-if="editingSpeakerId === speakerId" class="w-56 p-3" @click.stop>
                          <div class="space-y-2">
                            <div class="text-xs font-medium text-muted-foreground">
                              重命名说话人
                            </div>
                            <div class="flex gap-2">
                              <Input
                                v-model="editingSpeakerName"
                                class="h-8 text-sm"
                                placeholder="输入名称"
                                @keydown.enter="saveRename"
                              />
                              <Button size="sm" class="h-8 px-3" @click="saveRename">
                                <Check class="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div v-if="selectedSpeaker" class="w-px h-5 bg-border/50" />

                    <button
                      v-if="selectedSpeaker"
                      class="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-medium transition-all border"
                      :class="onlyShowSelected
                        ? 'bg-primary text-primary-foreground border-transparent'
                        : 'bg-transparent text-muted-foreground border-border/50 hover:bg-muted/40'"
                      @click="toggleOnlyShow"
                    >
                      <component :is="onlyShowSelected ? Eye : EyeOff" class="w-3.5 h-3.5" />
                      {{ onlyShowSelected ? '显示全部' : '只看 TA' }}
                    </button>
                  </div>
                </div>

                <div class="space-y-2 relative" @scroll="onSegmentsScroll">
                  <!-- 回到播放位置按钮 -->
                  <Button
                    v-if="isUserInteracting && isCurrentTaskPlaying"
                    variant="secondary"
                    size="sm"
                    class="sticky top-2 left-full -translate-x-full shadow-lg z-10 gap-1.5"
                    @click="scrollToCurrentSegment"
                  >
                    <LocateFixed class="w-4 h-4" />
                    回到播放位置
                  </Button>
                  <div
                    v-for="(seg, i) in filteredSegments"
                    :key="i"
                    :ref="el => segmentRefs[i] = el as HTMLElement"
                    class="flex gap-3 p-3 rounded-xl transition-all"
                    :class="[
                      isThisCurrentTask && activeSegmentIndex === i ? 'bg-primary/10 border-l-4 border-primary' : 'hover:bg-muted/30',
                    ]"
                  >
                    <button
                      class="font-mono text-xs px-2 py-1 rounded-lg h-fit shrink-0 transition-colors"
                      :class="isThisCurrentTask && activeSegmentIndex === i ? 'bg-primary text-primary-foreground' : 'text-muted-foreground bg-muted/50 hover:bg-muted'"
                      :title="isThisCurrentTask ? '点击跳转到此处' : ''"
                      @click="seekToSegment(seg.start)"
                    >
                      {{ formatDuration(seg.start) }}
                    </button>
                    <div class="flex-1 min-w-0 space-y-1">
                      <div v-if="seg.speaker" class="flex items-center gap-1.5">
                        <span
                          class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-medium text-white"
                          :class="getSpeakerColor(seg.speaker)?.bg"
                        >
                          <template v-if="getSpeakerAvatarText(seg.speaker)">{{ getSpeakerAvatarText(seg.speaker) }}</template>
                          <User v-else class="w-3 h-3 text-white" />
                        </span>
                        <span class="text-xs font-medium" :class="getSpeakerColor(seg.speaker)?.text">
                          {{ seg.displayName }}
                        </span>
                      </div>
                      <div class="text-sm leading-relaxed text-foreground/80">
                        {{ seg.text }}
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>
