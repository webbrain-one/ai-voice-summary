<script setup lang="ts">
import { Clock, HelpCircle, Menu, Settings, Upload, X } from 'lucide-vue-next'
import OnboardingGuide from '@/components/OnboardingGuide.vue'
import { Toaster } from '@/components/ui/toast'

useHead({
  title: '语音妙记 - AI 智能会议纪要',
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
  ],
  meta: [
    { name: 'description', content: '上传音频文件，AI 自动转写文字并生成智能总结和会议纪要' },
  ],
})

const route = useRoute()
const onboardingRef = ref<InstanceType<typeof OnboardingGuide> | null>(null)
const mobileMenuOpen = ref(false)

// 播放器状态
const { currentTask } = useAudioPlayer()
const hasActivePlayer = computed(() => !!currentTask.value)

function openGuide() {
  onboardingRef.value?.openGuide()
}

// 路由变化时关闭移动端菜单
watch(() => route.path, () => {
  mobileMenuOpen.value = false
})
</script>

<template>
  <div class="min-h-screen bg-background font-sans">
    <Toaster />
    <OnboardingGuide ref="onboardingRef" />

    <!-- 导航栏 - 液态玻璃效果 -->
    <header class="sticky top-0 z-50 w-full glass">
      <div class="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
        <!-- Logo -->
        <NuxtLink to="/" class="flex items-center gap-2 sm:gap-3 group">
          <div class="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-foreground text-background transition-transform duration-300 group-hover:scale-105">
            <span class="text-base sm:text-lg">🎙️</span>
          </div>
          <span class="text-base sm:text-lg font-semibold tracking-tight">语音妙记</span>
        </NuxtLink>

        <!-- 桌面端导航 -->
        <div class="hidden sm:flex items-center gap-3">
          <nav class="flex items-center gap-1 p-1 rounded-2xl bg-muted/50">
            <NuxtLink
              to="/"
              class="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200"
              :class="route.path === '/'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'"
            >
              <Upload class="w-4 h-4" />
              上传
            </NuxtLink>
            <NuxtLink
              to="/history"
              class="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200"
              :class="route.path === '/history'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'"
            >
              <Clock class="w-4 h-4" />
              历史
            </NuxtLink>
            <NuxtLink
              to="/settings"
              class="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200"
              :class="route.path === '/settings'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'"
            >
              <Settings class="w-4 h-4" />
              设置
            </NuxtLink>
          </nav>

          <!-- 帮助按钮 -->
          <button
            class="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all"
            title="使用指南"
            @click="openGuide"
          >
            <HelpCircle class="w-5 h-5" />
          </button>
        </div>

        <!-- 移动端菜单按钮 -->
        <div class="flex sm:hidden items-center gap-2">
          <button
            class="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all"
            title="使用指南"
            @click="openGuide"
          >
            <HelpCircle class="w-5 h-5" />
          </button>
          <button
            class="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <X v-if="mobileMenuOpen" class="w-5 h-5" />
            <Menu v-else class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- 移动端导航菜单 -->
      <div
        v-if="mobileMenuOpen"
        class="sm:hidden border-t border-border/50 bg-background/95 backdrop-blur-xl"
      >
        <nav class="px-4 py-3 space-y-1">
          <NuxtLink
            to="/"
            class="flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all"
            :class="route.path === '/'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'"
          >
            <Upload class="w-5 h-5" />
            上传
          </NuxtLink>
          <NuxtLink
            to="/history"
            class="flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all"
            :class="route.path === '/history'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'"
          >
            <Clock class="w-5 h-5" />
            历史
          </NuxtLink>
          <NuxtLink
            to="/settings"
            class="flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all"
            :class="route.path === '/settings'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'"
          >
            <Settings class="w-5 h-5" />
            设置
          </NuxtLink>
        </nav>
      </div>
    </header>

    <!-- 主内容 -->
    <main class="px-4 sm:px-6 py-6 sm:py-10 transition-[padding-bottom] duration-300" :class="{ 'pb-20': hasActivePlayer }">
      <NuxtPage />
    </main>

    <!-- 全局音频播放器 -->
    <AudioPlayer />
  </div>
</template>
