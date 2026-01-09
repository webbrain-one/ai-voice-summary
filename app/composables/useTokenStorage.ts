/**
 * Token 存储 Composable - localStorage
 */

const TOKEN_KEY = "volcengine_mioji_token"
const APPID_KEY = "volcengine_mioji_appid"

export const useTokenStorage = () => {
  const token = useState<string>("vc_token", () => "")
  const appId = useState<string>("vc_appid", () => "")
  const isInitialized = useState<boolean>("vc_initialized", () => false)

  const init = () => {
    if (import.meta.client && !isInitialized.value) {
      token.value = localStorage.getItem(TOKEN_KEY) || ""
      appId.value = localStorage.getItem(APPID_KEY) || ""
      isInitialized.value = true
    }
  }

  const saveToken = (newToken: string) => {
    token.value = newToken
    if (import.meta.client) localStorage.setItem(TOKEN_KEY, newToken)
  }

  const saveAppId = (newAppId: string) => {
    appId.value = newAppId
    if (import.meta.client) localStorage.setItem(APPID_KEY, newAppId)
  }

  const saveCredentials = (newAppId: string, newToken: string) => {
    saveAppId(newAppId)
    saveToken(newToken)
  }

  const clearCredentials = () => {
    token.value = ""
    appId.value = ""
    if (import.meta.client) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(APPID_KEY)
    }
  }

  const isConfigured = computed(() => !!token.value && !!appId.value)

  if (import.meta.client) init()

  return {
    token: readonly(token),
    appId: readonly(appId),
    saveToken,
    saveAppId,
    saveCredentials,
    clearCredentials,
    isConfigured,
    init,
  }
}
