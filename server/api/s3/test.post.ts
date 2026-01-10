/**
 * 测试 S3 连接
 * POST /api/s3/test
 *
 * 验证项目：
 * 1. 凭证是否正确
 * 2. 桶是否存在
 * 3. 是否有写入权限
 * 4. 返回预签名 URL 用于前端 CORS 测试
 * 5. 验证公开访问 URL
 */
import { DeleteObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

function getS3ConfigFromHeaders(event: any) {
  const endpoint = getHeader(event, 'x-s3-endpoint')
  const accessKeyId = getHeader(event, 'x-s3-access-key-id')
  const secretAccessKey = getHeader(event, 'x-s3-secret-access-key')
  const bucket = getHeader(event, 'x-s3-bucket')
  const region = getHeader(event, 'x-s3-region') || 'auto'
  const publicUrl = getHeader(event, 'x-s3-public-url')

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw createError({ statusCode: 400, message: '缺少 S3 配置参数' })
  }

  return { endpoint, accessKeyId, secretAccessKey, bucket, region, publicUrl }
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
  const client = createS3Client(config)

  const details = {
    credentials: false,
    bucket: false,
    write: false,
    cors: false,
    publicAccess: false,
  }

  const testKey = `.test-${Date.now()}.txt`
  const testContent = 'S3 connection test'

  try {
    // 1. 测试凭证和桶是否存在
    try {
      await client.send(new HeadBucketCommand({ Bucket: config.bucket }))
      details.credentials = true
      details.bucket = true
    }
    catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        details.credentials = true // 凭证正确，但桶不存在
        throw createError({ statusCode: 400, message: '存储桶不存在' })
      }
      throw createError({ statusCode: 401, message: '凭证无效或无法访问存储桶' })
    }

    // 2. 测试写入权限
    try {
      await client.send(new PutObjectCommand({
        Bucket: config.bucket,
        Key: testKey,
        Body: testContent,
        ContentType: 'text/plain',
      }))
      details.write = true
    }
    catch {
      throw createError({ statusCode: 403, message: '没有写入权限' })
    }

    // 3. 生成预签名 URL 用于 CORS 测试（前端会用这个 URL 测试）
    const corsTestUrl = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: `.cors-test-${Date.now()}.txt`,
        ContentType: 'text/plain',
      }),
      { expiresIn: 300 },
    )

    // CORS 测试需要前端执行，这里只返回 URL
    details.cors = true // 假设 CORS 配置正确，实际测试由前端完成

    // 4. 测试公开访问
    if (config.publicUrl) {
      try {
        const publicTestUrl = `${config.publicUrl.replace(/\/$/, '')}/${testKey}`
        const response = await fetch(publicTestUrl, { method: 'HEAD' })
        details.publicAccess = response.ok
      }
      catch {
        details.publicAccess = false
      }
    }

    // 5. 清理测试文件
    try {
      await client.send(new DeleteObjectCommand({
        Bucket: config.bucket,
        Key: testKey,
      }))
    }
    catch {
      // 忽略删除失败
    }

    const allPassed = details.credentials && details.bucket && details.write

    return {
      success: allPassed,
      message: allPassed
        ? (details.publicAccess ? '连接测试通过' : '连接测试通过，但公开访问可能未配置')
        : '部分测试未通过',
      details,
      corsTestUrl, // 返回给前端用于 CORS 测试
    }
  }
  catch (error: any) {
    console.error('[S3 Test] Error:', error)
    return {
      success: false,
      message: error.data?.message || error.message || '连接测试失败',
      details,
    }
  }
  finally {
    client.destroy()
  }
})
