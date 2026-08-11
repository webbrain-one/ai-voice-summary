/**
 * 查询单个任务状态 API
 * GET /api/transcribe/:id
 *
 * 注意：虽然这个路由是 GET，但调用火山引擎时使用 POST
 */
import { randomUUID } from 'node:crypto'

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

export default defineEventHandler(async (event) => {
  const taskId = getRouterParam(event, 'id')

  if (!taskId) {
    throw createError({ statusCode: 400, message: '缺少任务 ID' })
  }

  const token = getHeader(event, 'x-vc-token')
  const appId = getHeader(event, 'x-vc-appid')

  if (!token || !appId) {
    throw createError({ statusCode: 401, message: '请先配置凭证' })
  }

  const apiBase = 'https://openspeech.bytedance.com/api/v3/auc/lark'

  try {
    const response = await $fetch<QueryResponse>(`${apiBase}/query`, {
      method: 'POST',
      timeout: 30000,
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

    return response
  }
  catch (error: any) {
    console.error('[API] Query error:', error)
    throw createError({ statusCode: error.status || 500, message: error.message || '查询失败' })
  }
})
