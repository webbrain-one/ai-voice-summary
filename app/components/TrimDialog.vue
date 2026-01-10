<script setup lang="ts">
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'
import { AlertTriangle, Loader2, Scissors } from 'lucide-vue-next'

const props = defineProps<{
  open: boolean
  file: File | null
  fileDuration: number // seconds
  reason: 'size' | 'duration' | 'both'
}>()

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'trimmed', file: File): void
}>()

const MAX_DURATION = 2 * 60 * 60 // 2 hours in seconds

const ffmpeg = ref<FFmpeg | null>(null)
const isLoading = ref(false)
const isProcessing = ref(false)
const progress = ref(0)
const errorMessage = ref('')

const startTime = ref(0)
const endTime = ref(0)

// Format seconds to HH:MM:SS
function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

// Parse HH:MM:SS to seconds
function parseTime(time: string): number {
  const parts = time.split(':').map(Number)
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  return 0
}

const startTimeStr = computed({
  get: () => formatTime(startTime.value),
  set: (val: string) => { startTime.value = parseTime(val) },
})

const endTimeStr = computed({
  get: () => formatTime(endTime.value),
  set: (val: string) => { endTime.value = parseTime(val) },
})

const trimDuration = computed(() => endTime.value - startTime.value)
const trimDurationStr = computed(() => formatTime(trimDuration.value))

const isValidRange = computed(() => {
  return startTime.value >= 0
    && endTime.value > startTime.value
    && endTime.value <= props.fileDuration
    && trimDuration.value <= MAX_DURATION
})

const reasonText = computed(() => {
  if (props.reason === 'size')
    return '文件大小超过 1GB'
  if (props.reason === 'duration')
    return '音频时长超过 2 小时'
  return '文件大小超过 1GB 且时长超过 2 小时'
})

// Initialize FFmpeg when dialog opens
watch(() => props.open, async (open) => {
  if (open && props.file) {
    errorMessage.value = ''
    // Set default end time to 2 hours or file duration (whichever is smaller)
    endTime.value = Math.min(props.fileDuration, MAX_DURATION)
    startTime.value = 0

    if (!ffmpeg.value) {
      await loadFFmpeg()
    }
  }
})

async function loadFFmpeg() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const ff = new FFmpeg()

    ff.on('progress', ({ progress: p }) => {
      progress.value = Math.round(p * 100)
    })

    // Load from CDN (single-threaded for compatibility)
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm'
    await ff.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    })

    ffmpeg.value = ff
  }
  catch (e: any) {
    errorMessage.value = `加载 FFmpeg 失败: ${e.message}`
  }
  finally {
    isLoading.value = false
  }
}

async function handleTrim() {
  if (!ffmpeg.value || !props.file || !isValidRange.value)
    return

  isProcessing.value = true
  progress.value = 0
  errorMessage.value = ''

  try {
    const ff = ffmpeg.value
    const inputName = `input${getFileExtension(props.file.name)}`
    const outputName = `output${getFileExtension(props.file.name)}`

    // Write input file
    await ff.writeFile(inputName, await fetchFile(props.file))

    // Run trim command
    // -ss: start time, -t: duration, -c copy: stream copy (fast, no re-encoding)
    const duration = endTime.value - startTime.value
    await ff.exec([
      '-ss',
      startTime.value.toString(),
      '-i',
      inputName,
      '-t',
      duration.toString(),
      '-c',
      'copy',
      outputName,
    ])

    // Read output file
    const data = await ff.readFile(outputName)
    const blob = new Blob([data], { type: props.file.type })
    const trimmedFile = new File([blob], props.file.name, { type: props.file.type })

    // Cleanup
    await ff.deleteFile(inputName)
    await ff.deleteFile(outputName)

    emit('trimmed', trimmedFile)
    emit('update:open', false)
  }
  catch (e: any) {
    errorMessage.value = `裁剪失败: ${e.message}`
  }
  finally {
    isProcessing.value = false
    progress.value = 0
  }
}

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.')
  return idx >= 0 ? filename.substring(idx) : '.mp3'
}

function handleClose() {
  if (!isProcessing.value) {
    emit('update:open', false)
  }
}

function formatSize(bytes: number): string {
  if (bytes === 0)
    return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`
}
</script>

<template>
  <Dialog :open="open" @update:open="handleClose">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle class="flex items-center gap-2">
          <Scissors class="w-5 h-5" />
          裁剪音频
        </DialogTitle>
        <DialogDescription>
          {{ reasonText }}，请裁剪文件后重新上传
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-6 py-4">
        <!-- File Info -->
        <div v-if="file" class="p-4 rounded-xl bg-muted/50 space-y-2">
          <div class="text-sm font-medium truncate">
            {{ file.name }}
          </div>
          <div class="flex gap-4 text-xs text-muted-foreground">
            <span>大小: {{ formatSize(file.size) }}</span>
            <span>时长: {{ formatTime(fileDuration) }}</span>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="isLoading" class="flex flex-col items-center gap-3 py-8">
          <Loader2 class="w-8 h-8 animate-spin text-muted-foreground" />
          <span class="text-sm text-muted-foreground">正在加载裁剪工具...</span>
        </div>

        <!-- Error State -->
        <div v-else-if="errorMessage" class="p-4 rounded-xl bg-destructive/10 text-destructive flex items-start gap-3">
          <AlertTriangle class="w-5 h-5 shrink-0 mt-0.5" />
          <span class="text-sm">{{ errorMessage }}</span>
        </div>

        <!-- Trim Controls -->
        <div v-else class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label>开始时间</Label>
              <Input
                v-model="startTimeStr"
                placeholder="00:00:00"
                :disabled="isProcessing"
              />
            </div>
            <div class="space-y-2">
              <Label>结束时间</Label>
              <Input
                v-model="endTimeStr"
                placeholder="02:00:00"
                :disabled="isProcessing"
              />
            </div>
          </div>

          <div class="text-sm text-muted-foreground">
            裁剪后时长: <span class="font-medium text-foreground">{{ trimDurationStr }}</span>
            <span v-if="trimDuration > MAX_DURATION" class="text-destructive ml-2">
              (超过 2 小时限制)
            </span>
          </div>

          <!-- Progress -->
          <div v-if="isProcessing" class="space-y-2">
            <Progress :model-value="progress" />
            <div class="text-xs text-center text-muted-foreground">
              处理中... {{ progress }}%
            </div>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" :disabled="isProcessing" @click="handleClose">
          取消
        </Button>
        <Button
          :disabled="isLoading || isProcessing || !isValidRange"
          @click="handleTrim"
        >
          <Loader2 v-if="isProcessing" class="w-4 h-4 mr-2 animate-spin" />
          <Scissors v-else class="w-4 h-4 mr-2" />
          开始裁剪
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
