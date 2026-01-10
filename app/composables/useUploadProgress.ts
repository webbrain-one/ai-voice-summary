/**
 * 统一的上传进度管理 Composable
 * 支持 tmpfiles.org 和 S3 上传的进度追踪
 */

import type { UploadProgress } from '~/types'

const TMPFILES_MAX_SIZE = 100 * 1024 * 1024 // 100MB

export function useUploadProgress() {
  const progress = ref<UploadProgress>({
    loaded: 0,
    total: 0,
    percent: 0,
    speed: 0,
    remainingTime: 0,
    status: 'idle',
  })

  let startTime = 0
  let lastLoaded = 0
  let lastTime = 0

  const reset = () => {
    progress.value = {
      loaded: 0,
      total: 0,
      percent: 0,
      speed: 0,
      remainingTime: 0,
      status: 'idle',
    }
    startTime = 0
    lastLoaded = 0
    lastTime = 0
  }

  const start = (total: number) => {
    reset()
    progress.value.total = total
    progress.value.status = 'uploading'
    startTime = Date.now()
    lastTime = startTime
  }

  const update = (loaded: number) => {
    const now = Date.now()
    const elapsed = (now - startTime) / 1000 // 秒

    // 计算瞬时速度 (使用最近一次更新的差值)
    const timeDiff = (now - lastTime) / 1000
    const loadedDiff = loaded - lastLoaded
    const instantSpeed = timeDiff > 0 ? loadedDiff / timeDiff : 0

    // 平滑速度计算 (加权平均)
    const avgSpeed = elapsed > 0 ? loaded / elapsed : 0
    const speed = instantSpeed > 0 ? instantSpeed * 0.7 + avgSpeed * 0.3 : avgSpeed

    // 计算剩余时间
    const remaining = progress.value.total - loaded
    const remainingTime = speed > 0 ? remaining / speed : 0

    progress.value = {
      ...progress.value,
      loaded,
      percent: progress.value.total > 0 ? Math.round((loaded / progress.value.total) * 100) : 0,
      speed,
      remainingTime,
    }

    lastLoaded = loaded
    lastTime = now
  }

  const complete = () => {
    progress.value = {
      ...progress.value,
      loaded: progress.value.total,
      percent: 100,
      status: 'completed',
      remainingTime: 0,
    }
  }

  const error = (message: string) => {
    progress.value = {
      ...progress.value,
      status: 'error',
      error: message,
    }
  }

  /**
   * 使用 XMLHttpRequest 上传文件到指定 URL (支持进度追踪)
   */
  const uploadWithProgress = async (
    url: string,
    file: File | Blob,
    options: {
      method?: 'PUT' | 'POST'
      headers?: Record<string, string>
      formData?: FormData
    } = {},
  ): Promise<Response> => {
    const { method = 'PUT', headers = {}, formData } = options

    start(file.size)

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          update(event.loaded)
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          complete()
          resolve(new Response(xhr.response, {
            status: xhr.status,
            statusText: xhr.statusText,
            headers: new Headers({
              'content-type': xhr.getResponseHeader('content-type') || '',
            }),
          }))
        }
        else {
          const errMsg = `上传失败: ${xhr.status} ${xhr.statusText}`
          error(errMsg)
          reject(new Error(errMsg))
        }
      }

      xhr.onerror = () => {
        const errMsg = '网络错误'
        error(errMsg)
        reject(new Error(errMsg))
      }

      xhr.onabort = () => {
        const errMsg = '上传已取消'
        error(errMsg)
        reject(new Error(errMsg))
      }

      xhr.open(method, url)

      for (const [key, value] of Object.entries(headers)) {
        xhr.setRequestHeader(key, value)
      }

      xhr.send(formData || file)
    })
  }

  /**
   * 上传文件到 tmpfiles.org (带进度)
   */
  const uploadToTmpFiles = async (file: File): Promise<string> => {
    if (file.size > TMPFILES_MAX_SIZE) {
      throw new Error(`文件大小超过 100MB 限制，请配置 S3 存储桶`)
    }

    const formData = new FormData()
    formData.append('file', file)

    start(file.size)

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          update(event.loaded)
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const result = JSON.parse(xhr.responseText)
            if (result.status !== 'success' || !result.data?.url) {
              throw new Error('临时服务器返回格式异常')
            }

            // 将页面 URL 转换为直链
            const directUrl = result.data.url
              .replace('http://', 'https://')
              .replace('tmpfiles.org/', 'tmpfiles.org/dl/')

            complete()
            resolve(directUrl)
          }
          catch (e: any) {
            error(e.message)
            reject(e)
          }
        }
        else {
          const errMsg = `上传失败: ${xhr.status}`
          error(errMsg)
          reject(new Error(errMsg))
        }
      }

      xhr.onerror = () => {
        const errMsg = '网络错误'
        error(errMsg)
        reject(new Error(errMsg))
      }

      xhr.open('POST', 'https://tmpfiles.org/api/v1/upload')
      xhr.send(formData)
    })
  }

  /**
   * 格式化文件大小
   */
  const formatSize = (bytes: number): string => {
    if (bytes === 0)
      return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`
  }

  /**
   * 格式化时间
   */
  const formatTime = (seconds: number): string => {
    if (seconds < 60)
      return `${Math.round(seconds)}秒`
    if (seconds < 3600)
      return `${Math.floor(seconds / 60)}分${Math.round(seconds % 60)}秒`
    return `${Math.floor(seconds / 3600)}时${Math.floor((seconds % 3600) / 60)}分`
  }

  const progressText = computed(() => {
    const p = progress.value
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

  return {
    progress: readonly(progress),
    progressText,
    reset,
    start,
    update,
    complete,
    error,
    uploadWithProgress,
    uploadToTmpFiles,
    formatSize,
    formatTime,
    TMPFILES_MAX_SIZE,
  }
}
