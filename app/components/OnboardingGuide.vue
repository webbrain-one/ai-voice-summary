<script setup lang="ts">
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileAudio,
  Key,
  Settings,
  Sparkles,
  Upload,
} from 'lucide-vue-next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const GUIDE_KEY = 'onboarding_completed'

const isOpen = ref(false)
const currentStep = ref(0)

const steps: {
  icon: Component
  title: string
  description: string
  tip: string
  action?: {
    label: string
    href: string
  }
}[] = [
  {
    icon: Sparkles,
    title: '欢迎使用语音妙记',
    description: '这是一个 AI 驱动的语音转写工具，可以将音视频文件快速转换为文字，并生成智能总结。',
    tip: '支持 MP3、WAV、M4A、MP4 等多种格式',
  },
  {
    icon: Key,
    title: '第一步：配置凭证',
    description: '使用前需要配置火山引擎的 AppId 和 Token。这些凭证仅保存在您的浏览器本地，不会上传到服务器。',
    tip: '前往「设置」页面进行配置',
    action: {
      label: '获取凭证',
      href: 'https://console.volcengine.com/speech/app',
    },
  },
  {
    icon: Upload,
    title: '第二步：上传音视频',
    description: '将音视频文件拖拽到上传区域，或点击选择文件。也可以直接粘贴音视频文件的 URL 链接。',
    tip: '单个文件最大支持 1GB',
  },
  {
    icon: FileAudio,
    title: '第三步：获取结果',
    description: '上传后系统会自动开始转写，完成后您可以查看文字内容、下载原音频，或复制转写结果。',
    tip: '转写记录会保存在「历史」页面',
  },
]

const isLastStep = computed(() => currentStep.value === steps.length - 1)
const progress = computed(() => ((currentStep.value + 1) / steps.length) * 100)

function nextStep() {
  if (isLastStep.value) {
    completeGuide()
  }
  else {
    currentStep.value++
  }
}

function prevStep() {
  if (currentStep.value > 0) {
    currentStep.value--
  }
}

function completeGuide() {
  isOpen.value = false
  if (import.meta.client) {
    localStorage.setItem(GUIDE_KEY, 'true')
  }
}

function skipGuide() {
  completeGuide()
}

function openGuide() {
  currentStep.value = 0
  isOpen.value = true
}

// 检查是否需要显示引导
onMounted(() => {
  const completed = localStorage.getItem(GUIDE_KEY)
  if (!completed) {
    // 延迟显示，让页面先加载完成
    setTimeout(() => {
      isOpen.value = true
    }, 500)
  }
})

// 暴露方法供外部调用
defineExpose({
  openGuide,
})
</script>

<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="sm:max-w-xl p-0 overflow-hidden rounded-3xl border-0 glass">
      <!-- 进度条 -->
      <div class="h-1 bg-muted/50">
        <div
          class="h-full bg-foreground transition-all duration-500 ease-out"
          :style="{ width: `${progress}%` }"
        />
      </div>

      <div class="p-8">
        <DialogHeader class="space-y-4">
          <!-- 步骤指示器 -->
          <div class="flex items-center justify-center gap-2 mb-2">
            <template v-for="(_, index) in steps" :key="index">
              <div
                class="w-2 h-2 rounded-full transition-all duration-300"
                :class="[
                  index === currentStep
                    ? 'w-8 bg-foreground'
                    : index < currentStep
                      ? 'bg-foreground/60'
                      : 'bg-muted-foreground/30',
                ]"
              />
            </template>
          </div>

          <!-- 图标 -->
          <div class="flex justify-center">
            <div class="w-20 h-20 rounded-3xl bg-foreground flex items-center justify-center">
              <component :is="steps[currentStep]?.icon" class="w-10 h-10 text-background" />
            </div>
          </div>

          <DialogTitle class="text-2xl font-bold text-center">
            {{ steps[currentStep]?.title }}
          </DialogTitle>

          <DialogDescription class="text-center text-base leading-relaxed">
            {{ steps[currentStep]?.description }}
          </DialogDescription>
        </DialogHeader>

        <!-- 提示卡片 -->
        <div class="mt-6 p-4 rounded-2xl bg-muted/50 flex items-start gap-3">
          <div class="w-8 h-8 rounded-xl bg-foreground/10 flex items-center justify-center shrink-0">
            <CheckCircle2 class="w-4 h-4 text-foreground" />
          </div>
          <div class="flex-1">
            <p class="text-sm text-muted-foreground">
              {{ steps[currentStep]!.tip }}
            </p>
            <!-- 外部链接 -->
            <a
              v-if="steps[currentStep]?.action"
              :href="steps[currentStep]?.action?.href"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 mt-2 text-sm font-medium text-foreground hover:underline"
            >
              {{ steps[currentStep]?.action?.label }}
              <ExternalLink class="w-3 h-3" />
            </a>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="mt-8 flex items-center justify-between">
          <button
            v-if="currentStep > 0"
            class="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            @click="prevStep"
          >
            上一步
          </button>
          <button
            v-else
            class="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            @click="skipGuide"
          >
            跳过引导
          </button>

          <Button
            size="lg"
            class="h-12 px-8 rounded-xl"
            @click="nextStep"
          >
            {{ isLastStep ? '开始使用' : '下一步' }}
            <ArrowRight v-if="!isLastStep" class="w-4 h-4 ml-2" />
          </Button>
        </div>

        <!-- 设置入口提示 -->
        <div v-if="currentStep === 1" class="mt-6 flex justify-center">
          <NuxtLink
            to="/settings"
            class="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            @click="completeGuide"
          >
            <Settings class="w-4 h-4" />
            立即前往设置
          </NuxtLink>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
