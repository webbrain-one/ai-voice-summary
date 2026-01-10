/**
 * S3 兼容存储配置和上传逻辑 Composable
 */

import type { MultipartUploadInfo, S3Config, UploadProgress } from '~/types'

const S3_CONFIG_KEY = 's3_storage_config'
const MULTIPART_THRESHOLD = 50 * 1024 * 1024 // 50MB 以上使用分片上传
const PART_SIZE = 5 * 1024 * 1024 // 5MB 分片大小
const MAX_CONCURRENT_UPLOADS = 3 // 最大并发上传数
const MAX_RETRIES = 3 // 每个分片最大重试次数

export function useS3Storage() {
  const config = useState<S3Config | null>('s3_config', () => null)
  const isInitialized = useState<boolean>('s3_initialized', () => false)

  const init = () => {
    if (import.meta.client && !isInitialized.value) {
      const saved = localStorage.getItem(S3_CONFIG_KEY)
      if (saved) {
        try {
          config.value = JSON.parse(saved)
        }
        catch {
          config.value = null
        }
      }
      isInitialized.value = true
    }
  }

  const saveConfig = (newConfig: S3Config) => {
    config.value = newConfig
    if (import.meta.client) {
      localStorage.setItem(S3_CONFIG_KEY, JSON.stringify(newConfig))
    }
  }

  const clearConfig = () => {
    config.value = null
    if (import.meta.client) {
      localStorage.removeItem(S3_CONFIG_KEY)
    }
  }

  const isConfigured = computed(() => {
    if (!isInitialized.value && import.meta.client) {
      return false
    }
    return !!(
      config.value?.endpoint
      && config.value?.accessKeyId
      && config.value?.secretAccessKey
      && config.value?.bucket
      && config.value?.publicUrl
    )
  })

  /**
   * 获取 S3 配置的请求头 (用于传递给后端 API)
   */
  const getS3Headers = (): Record<string, string> => {
    if (!config.value)
      return {}
    return {
      'x-s3-endpoint': config.value.endpoint,
      'x-s3-access-key-id': config.value.accessKeyId,
      'x-s3-secret-access-key': config.value.secretAccessKey,
      'x-s3-bucket': config.value.bucket,
      'x-s3-region': config.value.region || 'auto',
    }
  }

  /**
   * 生成唯一的文件 Key
   */
  const generateFileKey = (filename: string): string => {
    const timestamp = Date.now()
    const random = Math.random().toString(36).substring(2, 8)
    const safeName = filename.replace(/[^a-z0-9.-]/gi, '_')
    return `uploads/${timestamp}-${random}-${safeName}`
  }

  /**
   * 获取文件的公开访问 URL
   */
  const getPublicUrl = (key: string): string => {
    if (!config.value?.publicUrl)
      return ''
    const baseUrl = config.value.publicUrl.replace(/\/$/, '')
    return `${baseUrl}/${key}`
  }

  /**
   * 获取预签名上传 URL
   */
  const getPresignedUrl = async (key: string, contentType: string): Promise<string> => {
    const response = await $fetch<{ url: string }>('/api/s3/presign', {
      method: 'POST',
      headers: getS3Headers(),
      body: { key, contentType },
    })
    return response.url
  }

  /**
   * 简单上传 (小于 50MB 的文件)
   */
  const simpleUpload = async (
    file: File,
    onProgress?: (progress: UploadProgress) => void,
  ): Promise<string> => {
    const key = generateFileKey(file.name)
    const presignedUrl = await getPresignedUrl(key, file.type || 'application/octet-stream')

    // 使用 XMLHttpRequest 上传以追踪进度
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const startTime = Date.now()
      let lastLoaded = 0
      let lastTime = startTime

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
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
          onProgress?.({
            loaded: file.size,
            total: file.size,
            percent: 100,
            speed: 0,
            remainingTime: 0,
            status: 'completed',
          })
          resolve()
        }
        else {
          reject(new Error(`上传失败: ${xhr.status} ${xhr.statusText}`))
        }
      }

      xhr.onerror = () => reject(new Error('网络错误'))
      xhr.onabort = () => reject(new Error('上传已取消'))

      xhr.open('PUT', presignedUrl)
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
      xhr.send(file)
    })

    return getPublicUrl(key)
  }

  /**
   * 分片上传 (大于 50MB 的文件)
   */
  const multipartUpload = async (
    file: File,
    onProgress?: (progress: UploadProgress) => void,
  ): Promise<string> => {
    const key = generateFileKey(file.name)
    const contentType = file.type || 'application/octet-stream'

    // 1. 初始化分片上传
    const initResponse = await $fetch<{ uploadId: string }>('/api/s3/multipart/init', {
      method: 'POST',
      headers: getS3Headers(),
      body: { key, contentType },
    })

    const uploadId = initResponse.uploadId
    const totalParts = Math.ceil(file.size / PART_SIZE)
    const completedParts: Array<{ partNumber: number, etag: string }> = []
    let uploadedBytes = 0

    const uploadInfo: MultipartUploadInfo = {
      uploadId,
      key,
      completedParts: [],
      totalParts,
    }

    try {
      // 2. 分片上传
      const partNumbers = Array.from({ length: totalParts }, (_, i) => i + 1)

      // 使用并发控制上传分片
      const uploadPart = async (partNumber: number): Promise<void> => {
        const start = (partNumber - 1) * PART_SIZE
        const end = Math.min(start + PART_SIZE, file.size)
        const partBlob = file.slice(start, end)

        let retries = 0
        while (retries < MAX_RETRIES) {
          try {
            // 获取分片预签名 URL
            const presignResponse = await $fetch<{ url: string }>('/api/s3/multipart/presign', {
              method: 'POST',
              headers: getS3Headers(),
              body: { key, uploadId, partNumber },
            })

            // 上传分片
            const response = await fetch(presignResponse.url, {
              method: 'PUT',
              body: partBlob,
            })

            if (!response.ok) {
              throw new Error(`分片 ${partNumber} 上传失败: ${response.status}`)
            }

            const etag = response.headers.get('ETag') || ''
            completedParts.push({ partNumber, etag })
            uploadInfo.completedParts = completedParts

            // 更新进度
            uploadedBytes += partBlob.size
            onProgress?.({
              loaded: uploadedBytes,
              total: file.size,
              percent: Math.round((uploadedBytes / file.size) * 100),
              speed: 0, // 分片上传暂不计算速度
              remainingTime: 0,
              status: 'uploading',
            })

            return
          }
          catch (error) {
            retries++
            if (retries >= MAX_RETRIES) {
              throw error
            }
            // 等待后重试
            await new Promise(r => setTimeout(r, 1000 * retries))
          }
        }
      }

      // 并发上传分片
      const chunks: number[][] = []
      for (let i = 0; i < partNumbers.length; i += MAX_CONCURRENT_UPLOADS) {
        chunks.push(partNumbers.slice(i, i + MAX_CONCURRENT_UPLOADS))
      }

      for (const chunk of chunks) {
        await Promise.all(chunk.map(uploadPart))
      }

      // 3. 完成分片上传
      // 按 partNumber 排序
      completedParts.sort((a, b) => a.partNumber - b.partNumber)

      await $fetch('/api/s3/multipart/complete', {
        method: 'POST',
        headers: getS3Headers(),
        body: {
          key,
          uploadId,
          parts: completedParts,
        },
      })

      onProgress?.({
        loaded: file.size,
        total: file.size,
        percent: 100,
        speed: 0,
        remainingTime: 0,
        status: 'completed',
      })

      return getPublicUrl(key)
    }
    catch (error) {
      // 上传失败，取消分片上传
      try {
        await $fetch('/api/s3/multipart/abort', {
          method: 'POST',
          headers: getS3Headers(),
          body: { key, uploadId },
        })
      }
      catch {
        // 忽略取消失败
      }
      throw error
    }
  }

  /**
   * 上传文件到 S3 (自动选择简单上传或分片上传)
   */
  const uploadToS3 = async (
    file: File,
    onProgress?: (progress: UploadProgress) => void,
  ): Promise<string> => {
    if (!isConfigured.value) {
      throw new Error('请先配置 S3 存储桶')
    }

    if (file.size > MULTIPART_THRESHOLD) {
      return multipartUpload(file, onProgress)
    }
    else {
      return simpleUpload(file, onProgress)
    }
  }

  /**
   * 测试 S3 连接
   */
  const testConnection = async (testConfig?: S3Config): Promise<{
    success: boolean
    message: string
    details?: {
      credentials: boolean
      bucket: boolean
      write: boolean
      cors: boolean
      publicAccess: boolean
    }
  }> => {
    const cfg = testConfig || config.value
    if (!cfg) {
      return { success: false, message: '请先填写 S3 配置' }
    }

    const headers: Record<string, string> = {
      'x-s3-endpoint': cfg.endpoint,
      'x-s3-access-key-id': cfg.accessKeyId,
      'x-s3-secret-access-key': cfg.secretAccessKey,
      'x-s3-bucket': cfg.bucket,
      'x-s3-region': cfg.region || 'auto',
      'x-s3-public-url': cfg.publicUrl,
    }

    try {
      const result = await $fetch<{
        success: boolean
        message: string
        details?: {
          credentials: boolean
          bucket: boolean
          write: boolean
          cors: boolean
          publicAccess: boolean
        }
      }>('/api/s3/test', {
        method: 'POST',
        headers,
      })
      return result
    }
    catch (error: any) {
      return {
        success: false,
        message: error.data?.message || error.message || '连接测试失败',
      }
    }
  }

  // 初始化
  if (import.meta.client) {
    init()
  }

  onMounted(() => {
    init()
  })

  return {
    config: readonly(config),
    isConfigured,
    isInitialized: readonly(isInitialized),
    saveConfig,
    clearConfig,
    getS3Headers,
    generateFileKey,
    getPublicUrl,
    getPresignedUrl,
    uploadToS3,
    testConnection,
    MULTIPART_THRESHOLD,
    PART_SIZE,
  }
}
