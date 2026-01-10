import { randomUUID } from 'node:crypto'
/**
 * 批量查询任务状态 API
 * POST /api/transcribe/batch
 *
 * 火山引擎查询接口：
 * - 方法: POST
 * - 请求体: { TaskID: string }
 * - 响应: { Data: { Status, Result, TaskID, ErrCode, ErrMessage } }
 *
 * 转写结果文件格式 (AudioTranscriptionFile):
 * [{ sentence_id, content, start_time, end_time, speaker: { id, name }, ... }]
 *
 * 总结结果文件格式 (SummarizationFile):
 * { paragraph: string, title: string }
 */

interface QueryResponse {
  Code?: number
  Message?: string
  Data?: {
    TaskID: string
    Status: 'running' | 'success' | 'failed'
    ErrCode?: number
    ErrMessage?: string
    Result?: {
      AudioTranscriptionFile?: string
      SummarizationFile?: string
      ChapterFile?: string
      TranslationFile?: string
      InformationExtractionFile?: string
    }
  }
}

/** 转写结果文件中的句子格式 */
interface TranscriptionSentence {
  sentence_id: string
  paragraph_id?: string
  lang?: string
  content: string
  start_time: number
  end_time: number
  speaker?: {
    id: string
    name: string
    type?: number
  }
  words?: unknown
  channel_id?: number
}

/** 总结结果文件格式 */
interface SummaryFileContent {
  paragraph: string
  title: string
}

export default defineEventHandler(async (event) => {
  const body = await readBody<{ taskIds: string[] }>(event)

  if (!body?.taskIds?.length) {
    return { results: [] }
  }

  const token = getHeader(event, 'x-vc-token')
  const appId = getHeader(event, 'x-vc-appid')

  if (!token || !appId) {
    throw createError({ statusCode: 401, message: '请先配置凭证' })
  }

  const apiBase = 'https://openspeech.bytedance.com/api/v3/auc/lark'

  const results = await Promise.all(
    body.taskIds.map(async (taskId) => {
      try {
        const res = await $fetch<QueryResponse>(`${apiBase}/query`, {
          method: 'POST',
          headers: {
            'X-Api-Access-Key': token,
            'X-Api-App-Key': appId,
            'X-Api-Request-Id': randomUUID(),
            'X-Api-Resource-Id': 'volc.lark.minutes',
            'Content-Type': 'application/json',
          },
          body: {
            TaskID: taskId,
          },
        })

        if (!res.Data) {
          return { taskId, error: res.Message || '查询失败' }
        }

        const { Status, Result, ErrCode, ErrMessage } = res.Data

        // 任务失败
        if (Status === 'failed') {
          return {
            taskId,
            status: 'failed',
            error: ErrMessage || `错误码: ${ErrCode}`,
          }
        }

        // 任务进行中
        if (Status === 'running') {
          return {
            taskId,
            status: 'running',
            progress: 50,
          }
        }

        // 任务成功，需要下载转写结果文件
        if (Status === 'success' && Result?.AudioTranscriptionFile) {
          try {
            // 下载转写结果（句子数组）
            const sentences = await $fetch<TranscriptionSentence[]>(
              Result.AudioTranscriptionFile,
            )

            // 将句子数组转换为完整文本和分段信息
            const fullText = sentences.map(s => s.content).join('\n')
            const utterances = sentences.map(s => ({
              start_time: s.start_time,
              end_time: s.end_time,
              text: s.content,
              speaker: s.speaker?.id, // 保存原始 ID
              speakerName: s.speaker?.name, // 保存显示名称
            }))

            // 计算总时长（最后一句的结束时间）
            const duration = sentences.length > 0
              ? sentences[sentences.length - 1].end_time
              : 0

            // 尝试下载总结结果
            let summary: SummaryFileContent | undefined
            if (Result.SummarizationFile) {
              try {
                summary = await $fetch<SummaryFileContent>(Result.SummarizationFile)
              }
              catch {
                console.error(`[API] Failed to fetch summary for ${taskId}`)
              }
            }

            return {
              taskId,
              status: 'success',
              result: {
                text: fullText,
                utterances,
                duration,
                summary: summary?.paragraph,
                title: summary?.title,
              },
              files: {
                transcription: Result.AudioTranscriptionFile,
                summary: Result.SummarizationFile,
                chapter: Result.ChapterFile,
                translation: Result.TranslationFile,
                extraction: Result.InformationExtractionFile,
              },
            }
          }
          catch (fetchError: any) {
            console.error(`[API] Failed to fetch transcription file for ${taskId}:`, fetchError.message)
            return {
              taskId,
              status: 'success',
              result: { text: '转写结果获取失败，请稍后重试' },
              files: {
                transcription: Result.AudioTranscriptionFile,
                summary: Result.SummarizationFile,
              },
            }
          }
        }

        return {
          taskId,
          status: Status,
          message: res.Message,
        }
      }
      catch (e: any) {
        console.error(`[API] Batch query error for ${taskId}:`, e.message)
        return { taskId, error: e.message || '查询失败' }
      }
    }),
  )

  return { results }
})
