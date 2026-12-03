/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string
  // 更多环境变量...
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// 全局构建常量（vite define 注入，vite.config.ts）。
// 注意必须以「裸标识符」使用（如 Footer 里的 `__APP_VERSION__`）：
// define 是编译期标识符替换，`globalThis.__APP_VERSION__` 这类属性访问不会被替换。
// 另外声明要写在非模块 .d.ts 的顶层——写在 declare global {} 里会被静默忽略，全局不可见。
declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string

declare global {
  interface Window {
    BackgroundSlider: any
  }
}
