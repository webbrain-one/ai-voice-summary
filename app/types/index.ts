/**
 * 转写任务状态
 */
export type TaskStatus = "pending" | "processing" | "completed" | "failed"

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
}

/**
 * 转写结果
 */
export interface TranscriptionResult {
  /** 完整文本 */
  text: string
  /** 分段信息 */
  segments?: TranscriptionSegment[]
  /** 音频时长 (秒) */
  duration?: number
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
  /** 说话人标识 */
  speaker?: string
}
