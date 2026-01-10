/**
 * 转写业务逻辑 Composable
 */

import type { Task, UploadProgress } from '~/types'

const TMPFILES_MAX_SIZE = 100 * 1024 * 1024 // 100MB

export function useTranscription() {
  const { token, appId, isConfigured } = useTokenStorage()
  const { createTask, getAllTasks, getTask, deleteTask, getPendingTasks, updateSpeakerName: updateTaskSpeakerName } = useTaskStore()
  const { startPolling, pollNow, isPolling } = usePolling()
  const { isConfigured: isS3Configured, config: s3Config, uploadToS3 } = useS3Storage()
  const { formatSize, formatTime } = useUploadProgress()

  const isUploading = ref(false)
  const uploadProgress = ref<UploadProgress>({
    loaded: 0,
    total: 0,
    percent: 0,
    speed: 0,
    remainingTime: 0,
    status: 'idle',
  })
  const tasks = ref<Task[]>([])

  const loadTasks = async (): Promise<void> => {
    tasks.value = await getAllTasks()
  }

  /**
   * 根据文件大小和配置决定上传策略
   */
  const getUploadStrategy = (fileSize: number): 'tmpfiles' | 's3' | 'error' => {
    const isLargeFile = fileSize > TMPFILES_MAX_SIZE

    if (!isS3Configured.value) {
      // S3 未配置
      return isLargeFile ? 'error' : 'tmpfiles'
    }

    // S3 已配置
    if (s3Config.value?.autoFallback) {
      // 自动模式：小文件用 tmpfiles，大文件用 S3
      return isLargeFile ? 's3' : 'tmpfiles'
    }
    else {
      // 非自动模式：全部用 S3
      return 's3'
    }
  }

  /**
   * 上传文件并返回公开 URL
   */
  const uploadFile = async (file: File): Promise<string> => {
    const strategy = getUploadStrategy(file.size)

    if (strategy === 'error') {
      throw new Error(`文件大小超过 100MB 限制，请在设置中配置 S3 存储桶`)
    }

    const onProgress = (progress: UploadProgress) => {
      uploadProgress.value = progress
    }

    if (strategy === 's3') {
      return await uploadToS3(file, onProgress)
    }
    else {
      // tmpfiles 上传
      return await uploadToTmpFilesWithProgress(file, onProgress)
    }
  }

  /**
   * 上传到 tmpfiles.org (带进度追踪)
   */
  async function uploadToTmpFilesWithProgress(file: File, onProgress: (progress: UploadProgress) => void): Promise<string> {
    const formData = new FormData()
    formData.append('file', file)

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const startTime = Date.now()
      let lastLoaded = 0
      let lastTime = startTime

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const now = Date.now()
          const elapsed = (now - startTime) / 1000
          const timeDiff = (now - lastTime) / 1000
          const loadedDiff = event.loaded - lastLoaded

          const instantSpeed = timeDiff > 0 ? loadedDiff / timeDiff : 0
          const avgSpeed = elapsed > 0 ? event.loaded / elapsed : 0
          const speed = instantSpeed > 0 ? instantSpeed * 0.7 + avgSpeed * 0.3 : avgSpeed

          const remaining = event.total - event.loaded
          const remainingTime = speed > 0 ? remaining / speed : 0

          onProgress({
            loaded: event.loaded,
            total: event.total,
            percent: Math.round((event.loaded / event.total) * 100),
            speed,
            remainingTime,
            status: 'uploading',
          })

          lastLoaded = event.loaded
          lastTime = now
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const result = JSON.parse(xhr.responseText)
            if (result.status !== 'success' || !result.data?.url) {
              throw new Error('临时服务器返回格式异常')
            }

            const directUrl = result.data.url
              .replace('http://', 'https://')
              .replace('tmpfiles.org/', 'tmpfiles.org/dl/')

            onProgress({
              loaded: file.size,
              total: file.size,
              percent: 100,
              speed: 0,
              remainingTime: 0,
              status: 'completed',
            })

            resolve(directUrl)
          }
          catch (e: any) {
            onProgress({
              loaded: 0,
              total: file.size,
              percent: 0,
              speed: 0,
              remainingTime: 0,
              status: 'error',
              error: e.message,
            })
            reject(e)
          }
        }
        else {
          const errMsg = `上传失败: ${xhr.status}`
          onProgress({
            loaded: 0,
            total: file.size,
            percent: 0,
            speed: 0,
            remainingTime: 0,
            status: 'error',
            error: errMsg,
          })
          reject(new Error(errMsg))
        }
      }

      xhr.onerror = () => {
        const errMsg = '网络错误'
        onProgress({
          loaded: 0,
          total: file.size,
          percent: 0,
          speed: 0,
          remainingTime: 0,
          status: 'error',
          error: errMsg,
        })
        reject(new Error(errMsg))
      }

      xhr.open('POST', 'https://tmpfiles.org/api/v1/upload')
      xhr.send(formData)
    })
  }

  /**
   * 通过文件上传提交转写任务
   */
  const submitFile = async (file: File): Promise<Task> => {
    if (!isConfigured.value)
      throw new Error('请先配置 AppId 和 Token')

    isUploading.value = true
    uploadProgress.value = {
      loaded: 0,
      total: file.size,
      percent: 0,
      speed: 0,
      remainingTime: 0,
      status: 'uploading',
    }

    try {
      // 1. 上传文件获取 URL
      const fileUrl = await uploadFile(file)

      // 2. 提交转写任务
      const res = await $fetch<{ taskId: string, requestId: string }>('/api/transcribe', {
        method: 'POST',
        headers: { 'x-vc-token': token.value, 'x-vc-appid': appId.value },
        body: { fileUrl },
      })

      if (!res.taskId)
        throw new Error('提交失败')

      const task = await createTask({
        id: res.taskId,
        fileName: file.name,
        fileSize: file.size,
        audioBlob: file,
        fileUrl,
      })

      tasks.value.unshift(task)
      startPolling()
      return task
    }
    finally {
      isUploading.value = false
      uploadProgress.value = {
        loaded: 0,
        total: 0,
        percent: 0,
        speed: 0,
        remainingTime: 0,
        status: 'idle',
      }
    }
  }

  /**
   * 通过文件 URL 提交转写任务
   */
  const submitByUrl = async (fileUrl: string, fileName?: string): Promise<Task> => {
    if (!isConfigured.value)
      throw new Error('请先配置 AppId 和 Token')

    isUploading.value = true

    try {
      const res = await $fetch<{ taskId: string, requestId: string }>(
        '/api/transcribe',
        {
          method: 'POST',
          headers: { 'x-vc-token': token.value, 'x-vc-appid': appId.value },
          body: { fileUrl },
        },
      )

      if (!res.taskId)
        throw new Error('提交失败')

      const task = await createTask({
        id: res.taskId,
        fileName: fileName || fileUrl.split('/').pop() || '未知文件',
        fileSize: 0,
        fileUrl,
      })

      tasks.value.unshift(task)
      startPolling()
      return task
    }
    finally {
      isUploading.value = false
    }
  }

  const downloadAudio = async (taskId: string): Promise<void> => {
    const task = await getTask(taskId)
    if (!task?.audioBlob && !task?.fileUrl)
      throw new Error('音频文件不存在')

    // 如果有 blob，直接下载
    if (task.audioBlob) {
      const url = URL.createObjectURL(task.audioBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = task.fileName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
    else if (task.fileUrl) {
      // 如果只有 URL，打开新窗口
      window.open(task.fileUrl, '_blank')
    }
  }

  const copyText = async (text: string): Promise<void> => {
    await navigator.clipboard.writeText(text)
  }

  const removeTask = async (taskId: string): Promise<void> => {
    await deleteTask(taskId)
    tasks.value = tasks.value.filter(t => t.id !== taskId)
  }

  const refreshTasks = async (): Promise<void> => {
    await pollNow()
    await loadTasks()
  }

  const updateSpeakerName = async (taskId: string, speakerId: string, name: string): Promise<void> => {
    await updateTaskSpeakerName(taskId, speakerId, name)
    // 更新本地任务状态
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      if (!task.speakerNames)
        task.speakerNames = {}
      task.speakerNames[speakerId] = name
    }
  }

  // 上传进度文本
  const uploadProgressText = computed(() => {
    const p = uploadProgress.value
    if (p.status === 'idle')
      return ''
    if (p.status === 'completed')
      return '上传完成'
    if (p.status === 'error')
      return p.error || '上传失败'

    const loaded = formatSize(p.loaded)
    const total = formatSize(p.total)
    const speed = formatSize(p.speed)
    const remaining = formatTime(p.remainingTime)

    return `${loaded} / ${total} (${p.percent}%) · ${speed}/s · 剩余 ${remaining}`
  })

  onMounted(async () => {
    await loadTasks()
    const pending = await getPendingTasks()
    if (pending.length > 0 && isConfigured.value)
      startPolling()
  })

  watch(isPolling, async (polling) => {
    if (!polling)
      await loadTasks()
  })

  return {
    tasks: readonly(tasks),
    isUploading: readonly(isUploading),
    uploadProgress: readonly(uploadProgress),
    uploadProgressText,
    isPolling,
    isConfigured,
    isS3Configured,
    submitFile,
    submitByUrl,
    loadTasks,
    downloadAudio,
    copyText,
    removeTask,
    refreshTasks,
    updateSpeakerName,
    getUploadStrategy,
    TMPFILES_MAX_SIZE,
  }
}
