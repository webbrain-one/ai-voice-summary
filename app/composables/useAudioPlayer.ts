/**
 * 音频播放器 Composable
 * 全局单例，管理音频播放状态和时间同步
 */

import type { Task } from '~/types'
import { useToast } from '@/components/ui/toast/use-toast'

export interface AudioPlayerState {
  currentTask: Task | null
  isPlaying: boolean
  isLoading: boolean
  currentTime: number // ms
  duration: number // ms
  error: string | null
}

// 全局单例状态
const state = reactive<AudioPlayerState>({
  currentTask: null,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  error: null,
})

// 全局 Audio 元素
let audioElement: HTMLAudioElement | null = null
let currentObjectUrl: string | null = null

// 清理 Object URL
function cleanupObjectUrl() {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl)
    currentObjectUrl = null
  }
}

export function useAudioPlayer() {
  const { getTask, saveTask } = useTaskStore()
  const { toast } = useToast()

  // 获取音频源 URL
  async function getAudioSource(task: Task): Promise<string> {
    if (task.audioBlob) {
      return URL.createObjectURL(task.audioBlob)
    }
    if (task.fileUrl) {
      return task.fileUrl
    }
    throw new Error('音频文件不可用，可能已过期或被删除')
  }

  // 缓存音频 blob 到 IndexedDB
  async function cacheAudioBlob(task: Task) {
    if (task.audioBlob || !task.fileUrl)
      return

    try {
      const response = await fetch(task.fileUrl, { signal: AbortSignal.timeout(30000) })
      if (response.ok) {
        const blob = await response.blob()
        // 更新 task store 中的 audioBlob
        const storedTask = await getTask(task.id)
        if (storedTask) {
          storedTask.audioBlob = blob
          await saveTask(storedTask)
          // 同时更新当前播放的 task
          if (state.currentTask?.id === task.id) {
            state.currentTask.audioBlob = blob
          }
        }
      }
    }
    catch {
      // 缓存失败不影响播放，静默忽略
    }
  }

  // 解析播放错误
  function parsePlayError(error: any, hasBlob: boolean): string {
    const message = error?.message?.toLowerCase() || ''

    if (message.includes('not allowed') || message.includes('autoplay')) {
      return '浏览器阻止了自动播放，请点击播放按钮'
    }
    if (message.includes('not supported') || message.includes('format')) {
      return '音频格式不受支持，请尝试转换后重新上传'
    }
    if (message.includes('network') || message.includes('fetch')) {
      return '网络连接失败，请检查网络后重试'
    }
    if (!hasBlob && (message.includes('cors') || message.includes('404') || message.includes('failed to load'))) {
      return '无法播放该音频，链接可能已失效或不支持跨域访问'
    }

    return error?.message || '播放失败，请重试'
  }

  // 初始化 Audio 元素
  function initAudioElement() {
    if (audioElement)
      return

    audioElement = new Audio()
    audioElement.preload = 'metadata'

    audioElement.addEventListener('timeupdate', () => {
      state.currentTime = (audioElement?.currentTime || 0) * 1000
    })

    audioElement.addEventListener('loadedmetadata', () => {
      state.duration = (audioElement?.duration || 0) * 1000
      state.isLoading = false
    })

    audioElement.addEventListener('play', () => {
      state.isPlaying = true
    })

    audioElement.addEventListener('pause', () => {
      state.isPlaying = false
    })

    audioElement.addEventListener('ended', () => {
      state.isPlaying = false
      state.currentTime = 0
    })

    audioElement.addEventListener('error', () => {
      const hasBlob = !!state.currentTask?.audioBlob
      state.error = parsePlayError(audioElement?.error, hasBlob)
      state.isPlaying = false
      state.isLoading = false
      toast({
        title: '播放失败',
        description: state.error,
        variant: 'destructive',
      })
    })

    audioElement.addEventListener('canplay', () => {
      state.isLoading = false
    })
  }

  // 播放任务音频
  async function play(task: Task) {
    initAudioElement()
    if (!audioElement)
      return

    // 如果是同一个任务，切换播放/暂停
    if (state.currentTask?.id === task.id) {
      if (state.isPlaying) {
        audioElement.pause()
      }
      else {
        await audioElement.play()
      }
      return
    }

    // 切换到新任务
    cleanupObjectUrl()
    state.currentTask = task
    state.isLoading = true
    state.error = null
    state.currentTime = 0
    state.duration = 0

    try {
      const source = await getAudioSource(task)

      // 如果是 blob URL，记录以便清理
      if (source.startsWith('blob:')) {
        currentObjectUrl = source
      }

      audioElement.src = source
      await audioElement.play()

      // 播放成功后，后台缓存 blob
      if (!task.audioBlob && task.fileUrl) {
        cacheAudioBlob(task)
      }
    }
    catch (error: any) {
      state.error = parsePlayError(error, !!task.audioBlob)
      state.isLoading = false
      toast({
        title: '播放失败',
        description: state.error,
        variant: 'destructive',
      })
    }
  }

  // 暂停
  function pause() {
    audioElement?.pause()
  }

  // 继续播放
  async function resume() {
    if (audioElement && state.currentTask) {
      await audioElement.play()
    }
  }

  // 停止并清理
  function stop() {
    if (audioElement) {
      audioElement.pause()
      audioElement.currentTime = 0
    }
    cleanupObjectUrl()
    state.currentTask = null
    state.isPlaying = false
    state.currentTime = 0
    state.duration = 0
    state.error = null
  }

  // 跳转到指定时间 (ms)
  function seek(timeMs: number) {
    if (audioElement) {
      audioElement.currentTime = timeMs / 1000
      state.currentTime = timeMs
    }
  }

  // 跳转到指定 segment
  function seekToSegment(segmentIndex: number) {
    const segments = state.currentTask?.result?.segments
    if (segments && segments[segmentIndex]) {
      seek(segments[segmentIndex].start)
    }
  }

  // 计算当前活跃的 segment 索引
  const currentSegmentIndex = computed(() => {
    if (!state.currentTask?.result?.segments)
      return -1
    const currentTimeMs = state.currentTime
    return state.currentTask.result.segments.findIndex(
      seg => seg.start <= currentTimeMs && seg.end >= currentTimeMs,
    )
  })

  // 检查是否正在播放指定任务
  function isPlayingTask(taskId: string) {
    return state.currentTask?.id === taskId && state.isPlaying
  }

  // 检查是否是当前任务（不管播放状态）
  function isCurrentTask(taskId: string) {
    return state.currentTask?.id === taskId
  }

  // 组件卸载时不清理，保持全局播放状态

  return {
    // 状态
    currentTask: computed(() => state.currentTask),
    isPlaying: computed(() => state.isPlaying),
    isLoading: computed(() => state.isLoading),
    currentTime: computed(() => state.currentTime),
    duration: computed(() => state.duration),
    error: computed(() => state.error),
    currentSegmentIndex,

    // 方法
    play,
    pause,
    resume,
    stop,
    seek,
    seekToSegment,
    isPlayingTask,
    isCurrentTask,
  }
}
