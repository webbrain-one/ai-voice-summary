/**
 * 生成 S3 预签名上传 URL
 * POST /api/s3/presign
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

interface PresignRequest {
  key: string
  contentType: string
}

function getS3ConfigFromHeaders(event: any) {
  const endpoint = getHeader(event, 'x-s3-endpoint')
  const accessKeyId = getHeader(event, 'x-s3-access-key-id')
  const secretAccessKey = getHeader(event, 'x-s3-secret-access-key')
  const bucket = getHeader(event, 'x-s3-bucket')
  const region = getHeader(event, 'x-s3-region') || 'auto'

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw createError({ statusCode: 400, message: '缺少 S3 配置参数' })
  }

  return { endpoint, accessKeyId, secretAccessKey, bucket, region }
}

function createS3Client(config: ReturnType<typeof getS3ConfigFromHeaders>) {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true, // 兼容各种 S3 服务
  })
}

export default defineEventHandler(async (event) => {
  const config = getS3ConfigFromHeaders(event)
  const body = await readBody<PresignRequest>(event)

  if (!body?.key) {
    throw createError({ statusCode: 400, message: '缺少文件 key' })
  }

  const client = createS3Client(config)

  try {
    const command = new PutObjectCommand({
      Bucket: config.bucket,
      Key: body.key,
      ContentType: body.contentType || 'application/octet-stream',
    })

    const url = await getSignedUrl(client, command, { expiresIn: 3600 }) // 1 小时有效

    return { url }
  }
  catch (error: any) {
    console.error('[S3 Presign] Error:', error)
    throw createError({
      statusCode: 500,
      message: error.message || '生成预签名 URL 失败',
    })
  }
  finally {
    client.destroy()
  }
})
