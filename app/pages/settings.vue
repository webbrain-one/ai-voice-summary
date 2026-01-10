<script setup lang="ts">
import type { S3Config } from '~/types'
import {
  AlertCircle,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Cloud,
  Database,
  FileAudio,
  HardDrive,
  Info,
  Key,
  Lightbulb,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast/use-toast'

const { toast } = useToast()
const { token, appId, saveCredentials, clearCredentials, isConfigured } = useTokenStorage()
const { clearAllTasks } = useTaskStore()
const { config: s3Config, isConfigured: isS3Configured, saveConfig: saveS3Config, clearConfig: clearS3Config, testConnection } = useS3Storage()

// 火山引擎凭证表单
const formAppId = ref(appId.value)
const formToken = ref(token.value)

// S3 配置表单
const showS3Config = ref(false)
const s3Testing = ref(false)
const s3TestResult = ref<{ success: boolean, message: string, details?: any } | null>(null)

const formS3 = ref<S3Config>({
  endpoint: '',
  accessKeyId: '',
  secretAccessKey: '',
  bucket: '',
  publicUrl: '',
  region: 'auto',
  autoFallback: false,
})

// 初始化表单值
watch([token, appId], () => {
  formAppId.value = appId.value
  formToken.value = token.value
})

watch(s3Config, (cfg) => {
  if (cfg) {
    formS3.value = { ...cfg }
  }
}, { immediate: true })

function handleSave() {
  if (!formAppId.value.trim() || !formToken.value.trim()) {
    toast({ title: '请填写完整信息', variant: 'destructive' })
    return
  }
  saveCredentials(formAppId.value.trim(), formToken.value.trim())
  toast({ title: '保存成功', description: '凭证已安全保存到本地' })
}

function handleClear() {
  clearCredentials()
  formAppId.value = ''
  formToken.value = ''
  toast({ title: '凭证已清除' })
}

async function handleClearData() {
  // eslint-disable-next-line no-alert
  if (!confirm('确定要清除所有转写记录吗？此操作不可恢复。'))
    return
  try {
    await clearAllTasks()
    toast({ title: '数据已清除' })
  }
  catch {
    toast({ title: '清除失败', variant: 'destructive' })
  }
}

// S3 相关操作
function handleSaveS3() {
  const cfg = formS3.value
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucket || !cfg.publicUrl) {
    toast({ title: '请填写完整的 S3 配置', variant: 'destructive' })
    return
  }
  saveS3Config(cfg)
  toast({ title: 'S3 配置已保存' })
}

function handleClearS3() {
  clearS3Config()
  formS3.value = {
    endpoint: '',
    accessKeyId: '',
    secretAccessKey: '',
    bucket: '',
    publicUrl: '',
    region: 'auto',
    autoFallback: false,
  }
  s3TestResult.value = null
  toast({ title: 'S3 配置已清除' })
}

async function handleTestS3() {
  s3Testing.value = true
  s3TestResult.value = null

  try {
    const result = await testConnection(formS3.value)
    s3TestResult.value = result
  }
  catch (error: any) {
    s3TestResult.value = {
      success: false,
      message: error.message || '测试失败',
    }
  }
  finally {
    s3Testing.value = false
  }
}
</script>

<template>
  <div class="max-w-xl mx-auto pb-20">
    <!-- 页面标题 -->
    <div class="py-8 sm:py-16 text-center">
      <h1 class="text-2xl sm:text-4xl font-bold tracking-tight">
        设置
      </h1>
      <p class="mt-2 sm:mt-3 text-sm sm:text-base text-muted-foreground">
        管理凭证和应用数据
      </p>
    </div>

    <div class="space-y-4 sm:space-y-6">
      <!-- 凭证配置 -->
      <div class="rounded-xl sm:rounded-2xl glass-subtle p-4 sm:p-6 space-y-4 sm:space-y-6">
        <div class="flex items-center gap-3 sm:gap-4">
          <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-foreground flex items-center justify-center">
            <Key class="w-5 h-5 sm:w-6 sm:h-6 text-background" />
          </div>
          <div>
            <h2 class="font-semibold text-sm sm:text-base">
              火山引擎凭证
            </h2>
            <p class="text-xs sm:text-sm text-muted-foreground">
              配置 API 访问密钥
            </p>
          </div>
        </div>

        <div class="p-3 sm:p-4 rounded-lg sm:rounded-xl bg-muted/30 text-xs sm:text-sm text-muted-foreground">
          请前往
          <a
            href="https://console.volcengine.com/speech/service/8"
            target="_blank"
            class="underline hover:text-foreground transition-colors"
          >
            火山引擎控制台
          </a>
          获取 AppId 和 Token
        </div>

        <div class="space-y-3 sm:space-y-4">
          <div class="space-y-1.5 sm:space-y-2">
            <Label for="appid" class="text-xs sm:text-sm">App ID</Label>
            <Input
              id="appid"
              v-model="formAppId"
              placeholder="请输入 App ID"
              class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
            />
          </div>

          <div class="space-y-1.5 sm:space-y-2">
            <Label for="token" class="text-xs sm:text-sm">Access Token</Label>
            <Input
              id="token"
              v-model="formToken"
              type="password"
              placeholder="请输入 Token"
              class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
            />
          </div>
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
          <Button size="lg" class="h-10 sm:h-12 px-4 sm:px-6 rounded-lg sm:rounded-xl text-sm" @click="handleSave">
            <Check class="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
            保存
          </Button>
          <Button
            v-if="isConfigured"
            variant="outline"
            size="lg"
            class="h-10 sm:h-12 rounded-lg sm:rounded-xl text-sm"
            @click="handleClear"
          >
            清除凭证
          </Button>
        </div>

        <div v-if="isConfigured" class="flex items-center gap-2 sm:gap-3 p-3 sm:p-4 rounded-lg sm:rounded-xl bg-foreground/5">
          <CheckCircle class="w-4 h-4 sm:w-5 sm:h-5 text-foreground" />
          <span class="text-xs sm:text-sm font-medium">凭证已配置，可以开始使用</span>
        </div>
      </div>

      <!-- S3 存储配置 -->
      <div class="rounded-xl sm:rounded-2xl glass-subtle p-4 sm:p-6 space-y-4 sm:space-y-6">
        <div
          class="flex items-center justify-between cursor-pointer"
          @click="showS3Config = !showS3Config"
        >
          <div class="flex items-center gap-3 sm:gap-4">
            <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-500/10 flex items-center justify-center">
              <Cloud class="w-5 h-5 sm:w-6 sm:h-6 text-blue-500" />
            </div>
            <div>
              <h2 class="font-semibold text-sm sm:text-base">
                S3 存储配置
                <span v-if="isS3Configured" class="ml-1.5 sm:ml-2 text-xs text-green-500">已配置</span>
              </h2>
              <p class="text-xs sm:text-sm text-muted-foreground">
                可选：配置 S3 兼容存储以支持大文件上传
              </p>
            </div>
          </div>
          <component :is="showS3Config ? ChevronUp : ChevronDown" class="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
        </div>

        <div v-if="showS3Config" class="space-y-4 sm:space-y-6">
          <!-- 说明 -->
          <div class="p-3 sm:p-4 rounded-lg sm:rounded-xl bg-blue-500/5 border border-blue-500/10 text-xs sm:text-sm space-y-1.5 sm:space-y-2">
            <p class="font-medium text-blue-600 dark:text-blue-400">
              为什么需要配置 S3？
            </p>
            <p class="text-muted-foreground">
              默认使用 tmpfiles.org 上传，但限制 100MB。配置 S3 兼容存储（如 Cloudflare R2）后可上传最大 1GB 的文件。
            </p>
          </div>

          <!-- 表单 -->
          <div class="space-y-3 sm:space-y-4">
            <div class="space-y-1.5 sm:space-y-2">
              <Label for="s3-endpoint" class="text-xs sm:text-sm">S3 端点 (Endpoint)</Label>
              <Input
                id="s3-endpoint"
                v-model="formS3.endpoint"
                placeholder="https://xxx.r2.cloudflarestorage.com"
                class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div class="space-y-1.5 sm:space-y-2">
                <Label for="s3-access-key" class="text-xs sm:text-sm">Access Key ID</Label>
                <Input
                  id="s3-access-key"
                  v-model="formS3.accessKeyId"
                  placeholder="访问密钥 ID"
                  class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
                />
              </div>
              <div class="space-y-1.5 sm:space-y-2">
                <Label for="s3-secret-key" class="text-xs sm:text-sm">Secret Access Key</Label>
                <Input
                  id="s3-secret-key"
                  v-model="formS3.secretAccessKey"
                  type="password"
                  placeholder="访问密钥"
                  class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div class="space-y-1.5 sm:space-y-2">
                <Label for="s3-bucket" class="text-xs sm:text-sm">存储桶名称</Label>
                <Input
                  id="s3-bucket"
                  v-model="formS3.bucket"
                  placeholder="my-audio-bucket"
                  class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
                />
              </div>
              <div class="space-y-1.5 sm:space-y-2">
                <Label for="s3-region" class="text-xs sm:text-sm">区域 (可选)</Label>
                <Input
                  id="s3-region"
                  v-model="formS3.region"
                  placeholder="auto"
                  class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
                />
              </div>
            </div>

            <div class="space-y-1.5 sm:space-y-2">
              <Label for="s3-public-url" class="text-xs sm:text-sm">公开访问 URL</Label>
              <Input
                id="s3-public-url"
                v-model="formS3.publicUrl"
                placeholder="https://pub-xxx.r2.dev 或 https://cdn.example.com"
                class="h-10 sm:h-12 rounded-lg sm:rounded-xl bg-background/50 text-sm"
              />
              <p class="text-xs text-muted-foreground">
                文件上传后的公开访问地址前缀，用于提交给转写服务
              </p>
            </div>

            <!-- 自动模式开关 -->
            <div class="flex items-center justify-between p-3 sm:p-4 rounded-lg sm:rounded-xl bg-muted/30">
              <div>
                <p class="text-xs sm:text-sm font-medium">
                  自动模式
                </p>
                <p class="text-xs text-muted-foreground">
                  开启后，100MB 以内文件优先使用 tmpfiles.org，仅大文件使用 S3
                </p>
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="formS3.autoFallback"
                class="relative inline-flex h-5 w-9 sm:h-6 sm:w-11 items-center rounded-full transition-colors shrink-0 ml-3"
                :class="formS3.autoFallback ? 'bg-blue-500' : 'bg-muted'"
                @click="formS3.autoFallback = !formS3.autoFallback"
              >
                <span
                  class="inline-block h-3.5 w-3.5 sm:h-4 sm:w-4 transform rounded-full bg-white transition-transform"
                  :class="formS3.autoFallback ? 'translate-x-4 sm:translate-x-6' : 'translate-x-1'"
                />
              </button>
            </div>
          </div>

          <!-- CORS 配置说明 -->
          <div class="p-3 sm:p-4 rounded-lg sm:rounded-xl bg-amber-500/5 border border-amber-500/10 text-xs sm:text-sm space-y-2 sm:space-y-3">
            <p class="font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1.5 sm:gap-2">
              <AlertCircle class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              CORS 配置（必须）
            </p>
            <p class="text-muted-foreground">
              请在 S3 控制台配置 CORS，允许浏览器直接上传文件：
            </p>
            <pre class="p-2 sm:p-3 rounded-md sm:rounded-lg bg-background/50 text-xs overflow-x-auto"><code>{
  "AllowedOrigins": ["*"],
  "AllowedMethods": ["GET", "PUT", "HEAD"],
  "AllowedHeaders": ["*"],
  "ExposeHeaders": ["ETag"],
  "MaxAgeSeconds": 3600
}</code></pre>
          </div>

          <!-- 公开访问说明 -->
          <div class="p-3 sm:p-4 rounded-lg sm:rounded-xl bg-muted/30 text-xs sm:text-sm space-y-1.5 sm:space-y-2">
            <p class="font-medium flex items-center gap-1.5 sm:gap-2">
              <HardDrive class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              读写策略建议
            </p>
            <ul class="text-muted-foreground space-y-0.5 sm:space-y-1 list-disc list-inside">
              <li>写入：使用 API Token（通过预签名 URL）</li>
              <li>读取：配置公开访问（Cloudflare R2 可开启 R2.dev 子域名）</li>
            </ul>
          </div>

          <!-- 操作按钮 -->
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
            <Button size="lg" class="h-10 sm:h-12 px-4 sm:px-6 rounded-lg sm:rounded-xl text-sm" @click="handleSaveS3">
              <Check class="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
              保存配置
            </Button>
            <Button
              variant="outline"
              size="lg"
              class="h-10 sm:h-12 rounded-lg sm:rounded-xl text-sm"
              :disabled="s3Testing"
              @click="handleTestS3"
            >
              <Loader2 v-if="s3Testing" class="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
              测试连接
            </Button>
            <Button
              v-if="isS3Configured"
              variant="outline"
              size="lg"
              class="h-10 sm:h-12 rounded-lg sm:rounded-xl text-sm"
              @click="handleClearS3"
            >
              清除配置
            </Button>
          </div>

          <!-- 测试结果 -->
          <div v-if="s3TestResult" class="p-3 sm:p-4 rounded-lg sm:rounded-xl" :class="s3TestResult.success ? 'bg-green-500/10' : 'bg-red-500/10'">
            <div class="flex items-center gap-1.5 sm:gap-2">
              <component :is="s3TestResult.success ? CheckCircle : XCircle" class="w-4 h-4 sm:w-5 sm:h-5" :class="s3TestResult.success ? 'text-green-500' : 'text-red-500'" />
              <span class="font-medium text-xs sm:text-sm" :class="s3TestResult.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'">
                {{ s3TestResult.message }}
              </span>
            </div>
            <div v-if="s3TestResult.details" class="mt-2 sm:mt-3 text-xs sm:text-sm text-muted-foreground space-y-0.5 sm:space-y-1">
              <p>凭证验证：{{ s3TestResult.details.credentials ? '通过' : '失败' }}</p>
              <p>存储桶存在：{{ s3TestResult.details.bucket ? '通过' : '失败' }}</p>
              <p>写入权限：{{ s3TestResult.details.write ? '通过' : '失败' }}</p>
              <p>公开访问：{{ s3TestResult.details.publicAccess ? '通过' : '未配置或失败' }}</p>
            </div>
          </div>

          <!-- 存储管理建议 -->
          <div class="p-3 sm:p-4 rounded-lg sm:rounded-xl bg-muted/30 text-xs sm:text-sm space-y-1.5 sm:space-y-2">
            <p class="font-medium flex items-center gap-1.5 sm:gap-2">
              <Lightbulb class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              存储空间管理建议
            </p>
            <p class="text-muted-foreground">
              上传的音视频文件会占用 S3 存储空间。建议在 S3 控制台配置生命周期规则，自动删除旧文件：
            </p>
            <ol class="text-muted-foreground space-y-0.5 sm:space-y-1 list-decimal list-inside">
              <li>进入 R2 存储桶设置</li>
              <li>点击「对象生命周期规则」</li>
              <li>添加规则：删除 7 天前的对象</li>
            </ol>
          </div>
        </div>
      </div>

      <!-- 数据管理 -->
      <div class="rounded-xl sm:rounded-2xl glass-subtle p-4 sm:p-6 space-y-3 sm:space-y-4">
        <div class="flex items-center gap-3 sm:gap-4">
          <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-muted flex items-center justify-center">
            <Database class="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground" />
          </div>
          <div>
            <h2 class="font-semibold text-sm sm:text-base">
              数据管理
            </h2>
            <p class="text-xs sm:text-sm text-muted-foreground">
              管理本地存储的数据
            </p>
          </div>
        </div>

        <p class="text-xs sm:text-sm text-muted-foreground">
          所有数据存储在浏览器本地，不会上传到任何服务器。清除数据将删除所有转写记录，此操作不可恢复。
        </p>

        <Button
          variant="outline"
          class="h-9 sm:h-11 rounded-lg sm:rounded-xl text-xs sm:text-sm text-red-500 hover:text-red-600 hover:bg-red-500/10 border-red-200 dark:border-red-900"
          @click="handleClearData"
        >
          <Trash2 class="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
          清除所有数据
        </Button>
      </div>

      <!-- 关于 -->
      <div class="rounded-xl sm:rounded-2xl glass-subtle p-4 sm:p-6 space-y-3 sm:space-y-4">
        <div class="flex items-center gap-3 sm:gap-4">
          <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-muted flex items-center justify-center">
            <Info class="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground" />
          </div>
          <div>
            <h2 class="font-semibold text-sm sm:text-base">
              关于
            </h2>
            <p class="text-xs sm:text-sm text-muted-foreground">
              应用信息
            </p>
          </div>
        </div>

        <p class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          语音妙记转写工具，基于火山引擎语音识别 API，支持音视频转写和 AI 智能总结。
        </p>

        <div class="flex flex-wrap gap-1.5 sm:gap-2">
          <span class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-muted/50 text-xs">
            <Lock class="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            本地存储
          </span>
          <span class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-muted/50 text-xs">
            <FileAudio class="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            多格式
          </span>
          <span class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-muted/50 text-xs">
            <Users class="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            说话人分离
          </span>
          <span class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-muted/50 text-xs">
            <Sparkles class="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            AI 总结
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
