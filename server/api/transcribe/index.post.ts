/**
 * 提交转写任务 API
 * POST /api/transcribe
 */
import { randomUUID } from "node:crypto"

export default defineEventHandler(async (event) => {
  const token = getHeader(event, "x-vc-token")
  const appId = getHeader(event, "x-vc-appid")

  if (!token || !appId) {
    throw createError({ statusCode: 401, message: "请先配置 Token 和 AppId" })
  }

  const formData = await readMultipartFormData(event)
  const audioFile = formData?.find((f) => f.name === "audio")

  if (!audioFile?.data || !audioFile.filename) {
    throw createError({ statusCode: 400, message: "请上传音频文件" })
  }

  const ext = audioFile.filename.split(".").pop()?.toLowerCase() || "mp3"
  const config = useRuntimeConfig()
  const apiBase = config.volcengineApiBase || "https://openspeech.bytedance.com/api/v3/auc/lark"

  try {
    const response = await $fetch<{ code: number; message: string; task_id?: string }>(
      `${apiBase}/submit`,
      {
        method: "POST",
        headers: {
          "X-Api-Access-Key": token,
          "X-Api-App-Key": appId,
          "X-Api-Resource-Id":"volc.lark.minutes",
          "X-Api-Request-Id": randomUUID(),
          "Content-Type": "application/json",
        },
        body: {
          Input: {
            Offline: {
              FileData: audioFile.data.toString("base64"),
              FileType: "audio",
            },
          },
          Params: {
            AllActivate: true,
            SourceLang: "zh_cn",
            AudioTranscriptionEnable: true,
            AudioTranscriptionParams: {
              SpeakerIdentification: true,
              NumberOfSpeaker: 0,
            },
          },
        },
      }
    )

    if (response.code !== 0 && !response.task_id) {
      throw createError({ statusCode: 400, message: response.message || "提交失败" })
    }

    return response
  } catch (error: any) {
    console.error("[API] Submit error:", error)
    if (error.statusCode) throw error
    throw createError({ statusCode: error.status || 500, message: error.message || "提交失败" })
  }
})
