<template>
  <UApp>
    <div class="min-h-screen bg-gray-50 dark:bg-gray-950">
      <!-- 导航栏 -->
      <header class="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        <div class="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <NuxtLink to="/" class="flex items-center gap-2 text-xl font-bold">
            <span>🎙️</span>
            <span>语音妙记</span>
          </NuxtLink>
          <nav class="flex items-center gap-4">
            <NuxtLink to="/" class="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
              上传转写
            </NuxtLink>
            <NuxtLink to="/history" class="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
              历史记录
            </NuxtLink>
            <NuxtLink to="/settings" class="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
              设置
            </NuxtLink>
          </nav>
        </div>
      </header>
      <!-- 主内容 -->
      <main class="max-w-5xl mx-auto px-4 py-8">
        <NuxtPage />
      </main>
    </div>
  </UApp>
</template>
