/**
 * 转写任务状态
 */
export type TaskStatus = 'pending' | 'processing' | 'completed' | 'failed'

/**
 * 转写任务记录
 */
export interface Task {
  /** 火山引擎返回的任务 ID */
  id: string
  /** 本地生成的 UUID */
  localId: string
  /** 原始文件名 */
  fileName: string
  /** 文件大小 (bytes) */
  fileSize: number
  /** 原始音频 Blob (用于下载) */
  audioBlob?: Blob
  /** 音频文件 URL (火山引擎 API 使用) */
  fileUrl?: string
  /** 任务状态 */
  status: TaskStatus
  /** 转写进度 (0-100) */
  progress: number
  /** 转写结果 */
  result?: TranscriptionResult
  /** 错误信息 */
  error?: string
  /** 创建时间戳 */
  createdAt: number
  /** 更新时间戳 */
  updatedAt: number
  /** 说话人名称映射 { speakerId: customName } */
  speakerNames?: Record<string, string>
}

/**
 * 转写结果
 */
export interface TranscriptionResult {
  /** 完整文本 */
  text: string
  /** 分段信息 */
  segments?: TranscriptionSegment[]
  /** 音频时长 (毫秒) */
  duration?: number
  /** AI 总结 */
  summary?: string
  /** AI 生成的标题 */
  title?: string
}

/**
 * 转写分段
 */
export interface TranscriptionSegment {
  /** 开始时间 (毫秒) */
  start: number
  /** 结束时间 (毫秒) */
  end: number
  /** 文本内容 */
  text: string
  /** 说话人标识 (原始 ID) */
  speaker?: string
  /** 说话人显示名称 */
  speakerName?: string
}

/**
 * S3 兼容存储配置
 */
export interface S3Config {
  /** S3 端点 URL */
  endpoint: string
  /** 访问密钥 ID */
  accessKeyId: string
  /** 访问密钥 */
  secretAccessKey: string
  /** 存储桶名称 */
  bucket: string
  /** 公开访问 URL 前缀 (如 https://pub-xxx.r2.dev) */
  publicUrl: string
  /** 区域 (可选，默认 auto) */
  region?: string
  /** 自动模式：100MB 以内优先用 tmpfiles.org */
  autoFallback: boolean
}

/**
 * 上传进度信息
 */
export interface UploadProgress {
  /** 已上传字节数 */
  loaded: number
  /** 总字节数 */
  total: number
  /** 进度百分比 (0-100) */
  percent: number
  /** 上传速度 (bytes/s) */
  speed: number
  /** 预估剩余时间 (秒) */
  remainingTime: number
  /** 上传状态 */
  status: 'idle' | 'uploading' | 'completed' | 'error'
  /** 错误信息 */
  error?: string
}

/**
 * 分片上传信息
 */
export interface MultipartUploadInfo {
  /** 上传 ID */
  uploadId: string
  /** 文件 Key */
  key: string
  /** 已完成的分片 */
  completedParts: Array<{ partNumber: number, etag: string }>
  /** 总分片数 */
  totalParts: number
}
