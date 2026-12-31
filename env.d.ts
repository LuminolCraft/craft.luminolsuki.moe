/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API 基地址（可选）。未配置时由 src/lib/api-base.ts 按构建模式回退：dev → localhost:8787，生产构建 → window.location.origin（同源反代） */
  readonly VITE_API_BASE_URL?: string
  /** 安全实时 WebSocket 的 Worker 源（如 wss://api.example.com）；未配置时生产自动用轮询兜底。 */
  readonly VITE_SECURITY_WS_URL?: string
}

declare module '*.json' {
  const content: any
  export default content
}
