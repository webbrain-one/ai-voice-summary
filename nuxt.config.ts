// https://nuxt.com/docs/api/configuration/nuxt-config

import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  features: {
    inlineStyles: true,
  },

  modules: ['shadcn-nuxt'],

  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },

  css: ['~/assets/css/main.css'],

  nitro: {
    preset: process.env.NITRO_PRESET || 'node-server',
  },

  vite: {
    plugins: [
      tailwindcss(),
    ],
  },
})
