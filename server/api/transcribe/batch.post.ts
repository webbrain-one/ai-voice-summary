
import { randomUUID } from "node:crypto"
/**
 * 批量查询任务状态 API
 * POST /api/transcribe/batch
 */

export default defineEventHandler(async (event) => {
  const body = await readBody<{ taskIds: string[] }>(event)

  if (!body?.taskIds?.length) {
    return { results: [] }
  }

  const token = getHeader(event, "x-vc-token")
  const appId = getHeader(event, "x-vc-appid")

  if (!token || !appId) {
    throw createError({ statusCode: 401, message: "请先配置凭证" })
  }

  const config = useRuntimeConfig()
  const apiBase = config.volcengineApiBase || "https://openspeech.bytedance.com/api/v3/auc/lark"

  const results = await Promise.all(
    body.taskIds.map(async (taskId) => {
      try {
        const res = await $fetch<{
          code: number
          message: string
          task_id: string
          status: string
          progress?: number
          result?: {
            text: string
            utterances?: Array<{
              start_time: number
              end_time: number
              text: string
              speaker?: string
            }>
            duration?: number
          }
        }>(`${apiBase}/query`, {
          method: "GET",
          headers: {
            Authorization: `Bearer;${token}`,
            "X-Api-App-Key": appId,
            "X-Api-Request-Id": randomUUID(),
            "X-Api-Resource-Id":"volc.lark.minutes",
          },
          query: { app_id: appId, task_id: taskId },
        })

        return {
          taskId,
          status: res.status,
          progress: res.progress,
          result: res.result,
          message: res.message,
        }
      } catch (e: any) {
        console.error(`[API] Batch query error for ${taskId}:`, e.message)
        return { taskId, error: e.message || "查询失败" }
      }
    })
  )

  return { results }
})
