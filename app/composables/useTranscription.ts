/**
 * 转写业务逻辑 Composable
 */

import type { Task } from "~/types"

export const useTranscription = () => {
  const { token, appId, isConfigured } = useTokenStorage()
  const { createTask, getAllTasks, getTask, deleteTask, getPendingTasks } = useTaskStore()
  const { startPolling, pollNow, isPolling } = usePolling()

  const isUploading = ref(false)
  const uploadProgress = ref(0)
  const tasks = ref<Task[]>([])

  const loadTasks = async (): Promise<void> => {
    tasks.value = await getAllTasks()
  }

  const submit = async (file: File): Promise<Task> => {
    if (!isConfigured.value) throw new Error("请先配置 AppId 和 Token")

    isUploading.value = true
    uploadProgress.value = 0

    try {
      const formData = new FormData()
      formData.append("audio", file)

      const res = await $fetch<{ task_id: string; code: number; message: string }>(
        "/api/transcribe",
        {
          method: "POST",
          headers: { "x-vc-token": token.value, "x-vc-appid": appId.value },
          body: formData,
        }
      )

      if (!res.task_id) throw new Error(res.message || "提交失败")

      const task = await createTask({
        id: res.task_id,
        fileName: file.name,
        fileSize: file.size,
        audioBlob: file,
      })

      tasks.value.unshift(task)
      startPolling()
      return task
    } finally {
      isUploading.value = false
      uploadProgress.value = 0
    }
  }

  const downloadAudio = async (taskId: string): Promise<void> => {
    const task = await getTask(taskId)
    if (!task?.audioBlob) throw new Error("音频文件不存在")

    const url = URL.createObjectURL(task.audioBlob)
    const a = document.createElement("a")
    a.href = url
    a.download = task.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const copyText = async (text: string): Promise<void> => {
    await navigator.clipboard.writeText(text)
  }

  const removeTask = async (taskId: string): Promise<void> => {
    await deleteTask(taskId)
    tasks.value = tasks.value.filter((t) => t.id !== taskId)
  }

  const refreshTasks = async (): Promise<void> => {
    await pollNow()
    await loadTasks()
  }

  onMounted(async () => {
    await loadTasks()
    const pending = await getPendingTasks()
    if (pending.length > 0 && isConfigured.value) startPolling()
  })

  watch(isPolling, async (polling) => {
    if (!polling) await loadTasks()
  })

  return {
    tasks: readonly(tasks),
    isUploading: readonly(isUploading),
    uploadProgress: readonly(uploadProgress),
    isPolling,
    isConfigured,
    submit,
    loadTasks,
    downloadAudio,
    copyText,
    removeTask,
    refreshTasks,
  }
}
