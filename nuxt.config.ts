// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  modules: ['@nuxt/ui'],

  css: ['~/assets/css/main.css'],

  // 运行时配置
  runtimeConfig: {
    // 服务端私有配置
    volcengineApiBase: 'https://openspeech.bytedance.com/api/v3/auc/lark',
  },

  // Nitro 配置 (Serverless 友好)
  nitro: {
    preset: 'node-server', // 可改为 'vercel', 'netlify', 'cloudflare' 等
  },
})
