# 🎙️ AI 语音妙记

基于火山引擎语音识别 API 的音频转写工具，使用 Nuxt 4 构建，完全 Serverless 友好。

## ✨ 特性

- 🚀 **Serverless 友好** - 后端完全无状态，可部署到 Vercel/Netlify/Cloudflare
- 💾 **本地存储** - Token 存储在 localStorage，任务记录存储在 IndexedDB
- 🔄 **智能轮询** - 自动查询任务状态，页面隐藏时暂停
- 📥 **音频下载** - 原始音频保存在本地，支持随时下载
- 🎨 **现代 UI** - 使用 Nuxt UI 4，支持深色模式
- 🗣️ **说话人分离** - 支持多人对话场景

## 🏗️ 架构

```
浏览器 (所有状态)                    Nuxt Server (无状态代理)
┌─────────────────────┐              ┌─────────────────────┐
│ localStorage        │              │                     │
│ - Token             │   ──────▶    │ POST /api/transcribe│ ──▶ 火山引擎
│ - AppId             │              │ GET  /api/transcribe│
│                     │   ◀──────    │ POST /api/batch     │ ◀──
│ IndexedDB           │              │                     │
│ - 任务记录          │              └─────────────────────┘
│ - 音频 Blob         │
└─────────────────────┘
```

## 📁 项目结构

```
├── app/
│   ├── app.vue                    # 根组件
│   ├── assets/css/main.css        # 全局样式
│   ├── components/
│   │   └── TaskCard.vue           # 任务卡片组件
│   ├── composables/
│   │   ├── useTokenStorage.ts     # Token 存储 (localStorage)
│   │   ├── useTaskStore.ts        # 任务存储 (IndexedDB)
│   │   ├── usePolling.ts          # 智能轮询
│   │   └── useTranscription.ts    # 转写业务逻辑
│   ├── pages/
│   │   ├── index.vue              # 首页 - 上传
│   │   ├── history.vue            # 历史记录
│   │   └── settings.vue           # 设置页面
│   └── types/
│       └── index.ts               # TypeScript 类型定义
├── server/
│   └── api/transcribe/
│       ├── index.post.ts          # 提交任务
│       ├── [id].get.ts            # 查询单个任务
│       └── batch.post.ts          # 批量查询
├── nuxt.config.ts
└── package.json
```

## 🚀 快速开始

### 1. 安装依赖

```bash
pnpm install
```

### 2. 启动开发服务器

```bash
pnpm dev
```

### 3. 配置凭证

1. 访问 http://localhost:3000/settings
2. 前往 [火山引擎控制台](https://console.volcengine.com/speech/service/8) 获取 AppId 和 Token
3. 填入并保存

### 4. 开始使用

1. 回到首页，拖拽或点击上传音频文件
2. 等待转写完成
3. 查看结果、复制文本或下载音频

## 🔧 部署

### Vercel

```bash
# 修改 nuxt.config.ts
nitro: {
  preset: 'vercel'
}

# 部署
vercel
```

### Netlify

```bash
# 修改 nuxt.config.ts
nitro: {
  preset: 'netlify'
}

# 部署
netlify deploy
```

### Cloudflare Pages

```bash
# 修改 nuxt.config.ts
nitro: {
  preset: 'cloudflare-pages'
}
```

## 📝 API 说明

### POST /api/transcribe

提交转写任务

**Headers:**
- `x-vc-token`: 火山引擎 Token
- `x-vc-appid`: 火山引擎 AppId

**Body:** `multipart/form-data`
- `audio`: 音频文件

**Response:**
```json
{
  "task_id": "xxx",
  "code": 0,
  "message": "success"
}
```

### GET /api/transcribe/:id

查询任务状态

### POST /api/transcribe/batch

批量查询任务状态

**Body:**
```json
{
  "taskIds": ["task1", "task2"]
}
```

## 🔒 隐私说明

- ✅ Token 仅存储在您的浏览器本地
- ✅ 音频文件仅存储在您的浏览器 IndexedDB
- ✅ 服务端不保存任何用户数据
- ✅ 音频数据直接发送到火山引擎，服务端仅作代理

## 📄 License

MIT
