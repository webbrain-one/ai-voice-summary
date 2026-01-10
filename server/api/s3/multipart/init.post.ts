/**
 * 初始化分片上传
 * POST /api/s3/multipart/init
 */
import { CreateMultipartUploadCommand, S3Client } from '@aws-sdk/client-s3'

interface InitRequest {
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
    forcePathStyle: true,
  })
}

export default defineEventHandler(async (event) => {
  const config = getS3ConfigFromHeaders(event)
  const body = await readBody<InitRequest>(event)

  if (!body?.key) {
    throw createError({ statusCode: 400, message: '缺少文件 key' })
  }

  const client = createS3Client(config)

  try {
    const command = new CreateMultipartUploadCommand({
      Bucket: config.bucket,
      Key: body.key,
      ContentType: body.contentType || 'application/octet-stream',
    })

    const response = await client.send(command)

    if (!response.UploadId) {
      throw new Error('创建分片上传失败：未返回 UploadId')
    }

    return { uploadId: response.UploadId }
  }
  catch (error: any) {
    console.error('[S3 Multipart Init] Error:', error)
    throw createError({
      statusCode: 500,
      message: error.message || '创建分片上传失败',
    })
  }
  finally {
    client.destroy()
  }
})
