/**
 * 完成分片上传
 * POST /api/s3/multipart/complete
 */
import { CompleteMultipartUploadCommand, S3Client } from '@aws-sdk/client-s3'

interface CompleteRequest {
  key: string
  uploadId: string
  parts: Array<{ partNumber: number, etag: string }>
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
  const body = await readBody<CompleteRequest>(event)

  if (!body?.key || !body?.uploadId || !body?.parts?.length) {
    throw createError({ statusCode: 400, message: '缺少必要参数' })
  }

  const client = createS3Client(config)

  try {
    const command = new CompleteMultipartUploadCommand({
      Bucket: config.bucket,
      Key: body.key,
      UploadId: body.uploadId,
      MultipartUpload: {
        Parts: body.parts.map(p => ({
          PartNumber: p.partNumber,
          ETag: p.etag,
        })),
      },
    })

    const response = await client.send(command)

    return {
      location: response.Location,
      key: response.Key,
      etag: response.ETag,
    }
  }
  catch (error: any) {
    console.error('[S3 Multipart Complete] Error:', error)
    throw createError({
      statusCode: 500,
      message: error.message || '完成分片上传失败',
    })
  }
  finally {
    client.destroy()
  }
})
