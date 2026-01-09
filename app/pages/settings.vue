<template>
  <div class="space-y-8">
    <div>
      <h1 class="text-3xl font-bold">设置</h1>
      <p class="text-gray-500 mt-2">配置火山引擎语音妙记凭证</p>
    </div>

    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-heroicons-key" class="w-5 h-5" />
          <span class="font-semibold">火山引擎凭证</span>
        </div>
      </template>

      <div class="space-y-6">
        <UAlert color="info" title="获取凭证" icon="i-heroicons-information-circle">
          <template #description>
            请前往 <a href="https://console.volcengine.com/speech/service/8" target="_blank" class="underline font-medium">火山引擎控制台</a> 获取 AppId 和 Token
          </template>
        </UAlert>

        <UFormField label="App ID" required>
          <UInput v-model="formAppId" placeholder="请输入 App ID" icon="i-heroicons-identification" />
        </UFormField>

        <UFormField label="Access Token" required>
          <UInput v-model="formToken" type="password" placeholder="请输入 Token" icon="i-heroicons-lock-closed" />
        </UFormField>

        <div class="flex items-center gap-3">
          <UButton @click="handleSave" icon="i-heroicons-check">保存</UButton>
          <UButton v-if="isConfigured" variant="soft" color="error" icon="i-heroicons-trash" @click="handleClear">
            清除凭证
          </UButton>
        </div>

        <UAlert v-if="isConfigured" color="success" title="凭证已配置" icon="i-heroicons-check-circle" />
      </div>
    </UCard>

    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-heroicons-circle-stack" class="w-5 h-5" />
          <span class="font-semibold">数据管理</span>
        </div>
      </template>
      <div class="space-y-4">
        <p class="text-gray-500 text-sm">所有数据存储在浏览器本地 (IndexedDB)，不会上传到服务器。</p>
        <UButton variant="soft" color="error" icon="i-heroicons-trash" @click="handleClearData">清除所有数据</UButton>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-heroicons-information-circle" class="w-5 h-5" />
          <span class="font-semibold">关于</span>
        </div>
      </template>
      <div class="space-y-2 text-sm text-gray-500">
        <p>语音妙记转写工具 - 基于火山引擎语音识别 API</p>
        <p>• 数据存储在浏览器本地</p>
        <p>• 支持多种音频格式</p>
        <p>• 支持说话人分离</p>
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
const toast = useToast()
const { token, appId, saveCredentials, clearCredentials, isConfigured } = useTokenStorage()
const { clearAllTasks } = useTaskStore()

const formAppId = ref(appId.value)
const formToken = ref(token.value)

watch([token, appId], () => { formAppId.value = appId.value; formToken.value = token.value })

const handleSave = () => {
  if (!formAppId.value.trim() || !formToken.value.trim()) {
    toast.add({ title: "请填写完整信息", color: "error" }); return
  }
  saveCredentials(formAppId.value.trim(), formToken.value.trim())
  toast.add({ title: "保存成功", color: "success" })
}

const handleClear = () => {
  clearCredentials(); formAppId.value = ""; formToken.value = ""
  toast.add({ title: "凭证已清除", color: "success" })
}

const handleClearData = async () => {
  if (!confirm("确定要清除所有转写记录吗？")) return
  try { await clearAllTasks(); toast.add({ title: "数据已清除", color: "success" }) }
  catch { toast.add({ title: "清除失败", color: "error" }) }
}
</script>
