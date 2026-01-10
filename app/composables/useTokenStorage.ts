/**
 * Token 存储 Composable - localStorage
 */

const TOKEN_KEY = 'volcengine_mioji_token'
const APPID_KEY = 'volcengine_mioji_appid'

export function useTokenStorage() {
  const token = useState<string>('vc_token', () => '')
  const appId = useState<string>('vc_appid', () => '')
  const isInitialized = useState<boolean>('vc_initialized', () => false)

  const init = () => {
    if (import.meta.client && !isInitialized.value) {
      token.value = localStorage.getItem(TOKEN_KEY) || ''
      appId.value = localStorage.getItem(APPID_KEY) || ''
      isInitialized.value = true
    }
  }

  const saveToken = (newToken: string) => {
    token.value = newToken
    if (import.meta.client)
      localStorage.setItem(TOKEN_KEY, newToken)
  }

  const saveAppId = (newAppId: string) => {
    appId.value = newAppId
    if (import.meta.client)
      localStorage.setItem(APPID_KEY, newAppId)
  }

  const saveCredentials = (newAppId: string, newToken: string) => {
    saveAppId(newAppId)
    saveToken(newToken)
  }

  const clearCredentials = () => {
    token.value = ''
    appId.value = ''
    if (import.meta.client) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(APPID_KEY)
    }
  }

  // isConfigured 需要考虑初始化状态
  // 在初始化完成前，返回 true 以避免阻止用户交互
  // 实际的验证会在提交时进行
  const isConfigured = computed(() => {
    // 如果还没初始化（SSR 或 hydration 中），暂时返回 true 让 UI 可交互
    if (!isInitialized.value && import.meta.client) {
      return true
    }
    return !!token.value && !!appId.value
  })

  // 立即尝试初始化
  if (import.meta.client) {
    init()
  }

  // 确保在 mounted 后也初始化一次
  onMounted(() => {
    init()
  })

  return {
    token: readonly(token),
    appId: readonly(appId),
    saveToken,
    saveAppId,
    saveCredentials,
    clearCredentials,
    isConfigured,
    isInitialized: readonly(isInitialized),
    init,
  }
}
