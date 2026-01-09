/**
 * 查询单个任务状态 API
 * GET /api/transcribe/:id
 */

export default defineEventHandler(async (event) => {
  const taskId = getRouterParam(event, "id")

  if (!taskId) {
    throw createError({ statusCode: 400, message: "缺少任务 ID" })
  }

  const token = getHeader(event, "x-vc-token")
  const appId = getHeader(event, "x-vc-appid")

  if (!token || !appId) {
    throw createError({ statusCode: 401, message: "请先配置凭证" })
  }

  const config = useRuntimeConfig()
  const apiBase = config.volcengineApiBase || "https://openspeech.bytedance.com/api/v3/auc/lark"

  try {
    const response = await $fetch(`${apiBase}/query`, {
      method: "GET",
      headers: {
        Authorization: `Bearer;${token}`,
        "X-Api-App-Key": appId,
      },
      query: { app_id: appId, task_id: taskId },
    })

    return response
  } catch (error: any) {
    console.error("[API] Query error:", error)
    throw createError({ statusCode: error.status || 500, message: error.message || "查询失败" })
  }
})
