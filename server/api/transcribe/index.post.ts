/**
 * 提交转写任务 API
 * POST /api/transcribe
 *
 * 支持两种请求方式：
 * 1. multipart/form-data: 上传文件，后端自动中转到 tmpfiles.org
 * 2. application/json: 直接传入文件 URL
 */
import { randomUUID } from 'node:crypto'

interface SubmitResponse {
  Data?: {
    TaskID: string
  }
}

interface TmpFilesResponse {
  status: string
  data: {
    url: string
  }
}

/**
 * 将文件上传到 tmpfiles.org 并返回直链
 */
async function uploadToTempServer(fileData: BlobPart, filename: string): Promise<string> {
  const form = new FormData()
  const blob = new Blob([fileData])
  form.append('file', blob, filename)

  const response = await fetch('https://tmpfiles.org/api/v1/upload', {
    method: 'POST',
    body: form,
  })

  if (!response.ok) {
    throw new Error(`临时服务器上传失败: ${response.status}`)
  }

  const result = await response.json() as TmpFilesResponse

  if (result.status !== 'success' || !result.data?.url) {
    throw new Error('临时服务器返回格式异常')
  }

  // 将页面 URL 转换为直链 (插入 /dl/)
  // http://tmpfiles.org/12345/file.mp3 -> https://tmpfiles.org/dl/12345/file.mp3
  const directUrl = result.data.url
    .replace('http://', 'https://')
    .replace('tmpfiles.org/', 'tmpfiles.org/dl/')

  return directUrl
}

/**
 * 调用火山引擎 API 提交转写任务
 */
async function submitToVolcEngine(
  fileUrl: string,
  fileType: 'audio' | 'video',
  token: string,
  appId: string,
): Promise<{ taskId: string, requestId: string }> {
  const apiBase = 'https://openspeech.bytedance.com/api/v3/auc/lark'
  const requestId = randomUUID()

  const response = await $fetch<SubmitResponse>(
    `${apiBase}/submit`,
    {
      method: 'POST',
      headers: {
        'X-Api-Access-Key': token,
        'X-Api-App-Key': appId,
        'X-Api-Resource-Id': 'volc.lark.minutes',
        'X-Api-Request-Id': requestId,
        'X-Api-Sequence': '-1',
        'Content-Type': 'application/json',
      },
      body: {
        Input: {
          Offline: {
            FileURL: fileUrl,
            FileType: fileType,
          },
        },
        Params: {
          AllActivate: true,
          SourceLang: 'zh_cn',
          AudioTranscriptionEnable: true,
          AudioTranscriptionParams: {
            SpeakerIdentification: true,
            NumberOfSpeaker: 0,
            NeedWordTimeSeries: false,
          },
          // 必须至少开启一个附加功能
          SummarizationEnabled: true,
          SummarizationParams: {
            Types: ['summary'],
          },
        },
      },
    },
  )

  if (!response.Data?.TaskID) {
    throw new Error('提交失败：未返回任务 ID')
  }

  return {
    taskId: response.Data.TaskID,
    requestId,
  }
}

export default defineEventHandler(async (event) => {
  const token = getHeader(event, 'x-vc-token')
  const appId = getHeader(event, 'x-vc-appid')

  if (!token || !appId) {
    throw createError({ statusCode: 401, message: '请先配置 Token 和 AppId' })
  }

  const contentType = getHeader(event, 'content-type') || ''

  let fileUrl: string
  let fileType: 'audio' | 'video' = 'audio'
  let fileName: string | undefined

  // Case A: 文件上传 (multipart/form-data)
  if (contentType.includes('multipart/form-data')) {
    const formData = await readMultipartFormData(event)
    const audioFile = formData?.find(f => f.name === 'audio')

    if (!audioFile?.data || !audioFile.filename) {
      throw createError({ statusCode: 400, message: '请上传音频文件' })
    }

    fileName = audioFile.filename

    // 判断文件类型
    const ext = audioFile.filename.split('.').pop()?.toLowerCase() || ''
    const videoExtensions = ['mp4', 'avi', 'mkv', 'mov', 'flv', 'wmv']
    fileType = videoExtensions.includes(ext) ? 'video' : 'audio'

    try {
      fileUrl = await uploadToTempServer(audioFile.data as BlobPart, audioFile.filename)
    }
    catch (error: any) {
      console.error('[API] Upload to temp server failed:', error)
      throw createError({ statusCode: 500, message: error.message || '文件上传失败' })
    }
  }
  // Case B: JSON 请求 (直接传 URL)
  else {
    const body = await readBody<{ fileUrl: string, fileType?: 'audio' | 'video' }>(event)

    if (!body?.fileUrl) {
      throw createError({ statusCode: 400, message: '请提供音频文件或 URL' })
    }

    fileUrl = body.fileUrl
    fileType = body.fileType || 'audio'
  }

  try {
    const result = await submitToVolcEngine(fileUrl, fileType, token, appId)
    return {
      ...result,
      fileName,
      fileUrl,
    }
  }
  catch (error: any) {
    console.error('[API] Submit error:', error)
    if (error.statusCode)
      throw error
    throw createError({
      statusCode: error.status || 500,
      message: error.data?.message || error.message || '提交失败',
    })
  }
})
