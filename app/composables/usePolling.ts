/**
 * 智能轮询 Composable
 */

import type { TaskStatus, TranscriptionResult } from '~/types'

export function usePolling() {
  const { token, appId } = useTokenStorage()
  const { getPendingTasks, batchUpdateTasks } = useTaskStore()

  const isPolling = ref(false)
  let pollTimer: ReturnType<typeof setTimeout> | null = null
  let pollCount = 0

  const getPollingInterval = (): number => {
    if (pollCount < 10)
      return 3000
    if (pollCount < 30)
      return 5000
    if (pollCount < 60)
      return 10000
    return 30000
  }

  const poll = async (): Promise<void> => {
    if (!token.value || !appId.value) {
      stopPolling()
      return
    }

    const pendingTasks = await getPendingTasks()
    if (pendingTasks.length === 0) {
      stopPolling()
      return
    }

    pollCount++

    try {
      const { results } = await $fetch<{
        results: Array<{
          taskId: string
          status?: string
          progress?: number
          result?: {
            text: string
            utterances?: Array<{ start_time: number, end_time: number, text: string, speaker?: string }>
            duration?: number
            summary?: string
            title?: string
          }
          error?: string
          message?: string
        }>
      }>('/api/transcribe/batch', {
        method: 'POST',
        headers: { 'x-vc-token': token.value, 'x-vc-appid': appId.value },
        body: { taskIds: pendingTasks.map(t => t.id) },
      })

      const updates: Array<{
        id: string
        status: TaskStatus
        progress?: number
        result?: TranscriptionResult
        error?: string
      }> = []

      for (const r of results) {
        if (r.status === 'success' || r.status === 'completed') {
          updates.push({
            id: r.taskId,
            status: 'completed',
            progress: 100,
            result: r.result
              ? {
                  text: r.result.text,
                  segments: r.result.utterances?.map(u => ({
                    start: u.start_time,
                    end: u.end_time,
                    text: u.text,
                    speaker: u.speaker,
                  })),
                  duration: r.result.duration,
                  summary: r.result.summary,
                  title: r.result.title,
                }
              : undefined,
          })
        }
        else if (r.status === 'failed' || r.error) {
          updates.push({ id: r.taskId, status: 'failed', error: r.message || r.error || '转写失败' })
        }
        else {
          updates.push({ id: r.taskId, status: 'processing', progress: r.progress || 50 })
        }
      }

      if (updates.length > 0)
        await batchUpdateTasks(updates)
    }
    catch (e) {
      console.error('[Polling] Error:', e)
    }

    scheduleNextPoll()
  }

  async function scheduleNextPoll() {
    const pending = await getPendingTasks()
    if (pending.length === 0) {
      stopPolling()
      return
    }
    pollTimer = setTimeout(poll, getPollingInterval())
  }

  const startPolling = (): void => {
    if (isPolling.value)
      return
    isPolling.value = true
    pollCount = 0
    poll()
  }

  function stopPolling() {
    isPolling.value = false
    pollCount = 0
    if (pollTimer) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  const pollNow = (): Promise<void> => {
    pollCount = 0
    return poll()
  }

  if (import.meta.client) {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling()
      }
      else {
        getPendingTasks().then((tasks) => {
          if (tasks.length > 0)
            startPolling()
        })
      }
    }
    onMounted(() => document.addEventListener('visibilitychange', handleVisibilityChange))
    onUnmounted(() => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      stopPolling()
    })
  }

  return { isPolling: readonly(isPolling), startPolling, stopPolling, pollNow }
}
